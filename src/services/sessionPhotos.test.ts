import { describe, it, expect } from 'vitest';
import { ActivityAttempt, ActivityLog, ActivitySession, AttemptOutcome } from '../domain/activityLog';
import { buildItemHistory } from '../domain/itemHistory';
import { MemoryRecord } from '../domain/memoryBank';
import { PatientProfile } from '../types/sneha';
import { PersonalQuestion } from '../shared/questions/types';
import { questionContextFor } from './questionService';
import {
  matchSpokenName, needsWhoStep, orderSessionPhotos, photoQuestionFor, rightToday, sessionPhotoPool, whoChoices, whoFeedback, whoHint
} from './sessionPhotos';

const profile = {
  id: 'p1', name: 'Synthetic Patient', honorific: 'Aita', age: 78, gender: '', primaryLanguage: 'en', hometown: '', pastProfession: '',
  interests: [], favoriteMusic: [], favoriteFood: [], favoriteFestivals: [], nostalgicMemories: [], routine: [],
  familyMembers: [
    { id: 'f1', name: 'Rina', relation: 'daughter', photoUrl: 'data:rina', favoriteSharedMemory: 'cooking pitha for Bihu' },
    { id: 'f2', name: 'Bikash Das', relation: 'son', photoMediaId: 'm2', photoUrl: '' },
    { id: 'f3', name: 'Moni', relation: 'granddaughter', photoUrl: '' } // no photo: never shown
  ],
  fontSizePreference: 'large', highContrastMode: false, voiceSpeed: 1, topicsToAvoid: []
} as unknown as PatientProfile;
const garden: MemoryRecord = {
  id: 'mem1', patient_id: 'p1', type: 'event', title: 'Morning tea in the garden', description: 'Tea with Rina under the mango tree', person_name: null,
  relationship: null, media_id: 'm9', tags: [], language: 'en', event_date: null, source: 'caregiver', confirmation_state: 'caregiver_confirmed',
  excluded: false, exclusion_reason: null, review_due: null, created_by: 'c', created_at: 'x', updated_at: 'x', state_changed_by: null, state_changed_at: null,
  version: 1, deleted_at: null
} as unknown as MemoryRecord;

let n = 0;
function photoResult(log: ActivityLog, day: string, id: string, outcome: AttemptOutcome) {
  const sid = `s${++n}`;
  const at = `${day}T04:00:00.000Z`;
  log.sessions.push({ id: sid, patient_id: 'p1', activity_type: 'photo_recall', difficulty: 1, language: 'en', started_at: at, ended_at: at, end_reason: 'completed' } as ActivitySession);
  log.attempts.push({ id: `a${n}`, session_id: sid, patient_id: 'p1', item_index: 0, attempt_no: 1, content_id: id, difficulty: 1, outcome, response_ms: 3000, hints_used: 0, input_mode: 'tap', asr_confidence: null, responded_at: at } as ActivityAttempt);
}
const ctxWith = (log: ActivityLog, bank: PersonalQuestion[] = []) => questionContextFor({ profile, memoryBank: [garden], log, timeZone: 'Asia/Kolkata', bank, easierDay: false });
const poolFor = (log: ActivityLog) => sessionPhotoPool(profile, [garden], new Set(ctxWith(log).topics.map(t => t.ref)));
const history = (log: ActivityLog) => buildItemHistory(log, { patientId: 'p1', timeZone: 'Asia/Kolkata', activityType: 'photo_recall' });

describe('the session picture step', () => {
  it('uses only the caregiver\'s photos, with the caregiver\'s words about each moment', () => {
    const pool = poolFor({ sessions: [], attempts: [] });
    expect(pool.map(p => [p.id, p.name, p.about])).toEqual([
      ['mem1', null, 'Morning tea in the garden; Tea with Rina under the mango tree'],
      ['f1', 'Rina', 'Rina (daughter); cooking pitha for Bihu'],
      ['f2', 'Bikash Das', 'Bikash Das (son)']
    ]);
  });

  it('a person got wrong before comes first, with "Who is with you?" before the question about the moment', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    photoResult(log, '2026-10-20', 'f2', 'correct');
    photoResult(log, '2026-10-21', 'f1', 'incorrect');
    const pool = poolFor(log);
    const ordered = orderSessionPhotos(pool, history(log), '2026-10-23', false);
    expect(ordered[0].id).toBe('f1');
    expect(needsWhoStep(ordered[0], pool, history(log))).toBe(true);
    // not for someone they know, and never for a photo of a moment without a person
    expect(needsWhoStep(pool.find(p => p.id === 'f2')!, pool, history(log))).toBe(false);
    expect(needsWhoStep(pool.find(p => p.id === 'mem1')!, pool, history(log))).toBe(false);
  });

  it('comes first in the very next session even when the mistake was made earlier today; not on a harder day', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    photoResult(log, '2026-10-23', 'f2', 'incorrect'); // Photo Recall this morning
    const pool = poolFor(log);
    expect(orderSessionPhotos(pool, history(log), '2026-10-23', false)[0].id).toBe('f2');
    const bikash = pool.find(p => p.id === 'f2')!;
    expect(needsWhoStep(bikash, pool, history(log))).toBe(true);
    expect(needsWhoStep(bikash, pool, history(log), { easier: true })).toBe(false);
    expect(orderSessionPhotos(pool, history(log), '2026-10-23', true)[0].id).not.toBe('f2');
    // named right in a session this afternoon: not asked again today, and no longer practised from tomorrow
    photoResult(log, '2026-10-23', 'f2', 'correct');
    expect(needsWhoStep(bikash, pool, history(log), { rightToday: rightToday(log, 'p1', 'Asia/Kolkata', '2026-10-23') })).toBe(false);
    photoResult(log, '2026-10-24', 'f2', 'correct');
    expect(needsWhoStep(bikash, pool, history(log))).toBe(false);
  });

  it('choices grow with the Photo Recall level and always include the person', () => {
    const pool = poolFor({ sessions: [], attempts: [] });
    const rina = pool.find(p => p.id === 'f1')!;
    expect(whoChoices(rina, pool, 1)).toEqual(['Bikash Das', 'Rina']);
    expect(whoChoices(rina, pool, 3)).toEqual(['Bikash Das', 'Rina']); // only two people have photos
    expect(whoChoices(pool.find(p => p.id === 'mem1')!, pool, 1)).toEqual([]);
  });

  it('a spoken answer counts only when it clearly names one choice', () => {
    const choices = ['Bikash Das', 'Rina'];
    expect(matchSpokenName('that is my Rina', choices)).toBe('Rina');
    expect(matchSpokenName('Bikash', choices)).toBe('Bikash Das');
    expect(matchSpokenName('rina and bikash', choices)).toBeNull();
    expect(matchSpokenName('my daughter', choices)).toBeNull();
  });

  it('feedback never says wrong: it simply names the person, in the patient\'s language', () => {
    const rina = poolFor({ sessions: [], attempts: [] }).find(p => p.id === 'f1')!;
    expect(whoFeedback('en', 'Aita', rina, true)).toBe('Yes — this is Rina, your daughter.');
    expect(whoFeedback('en', 'Aita', rina, false)).toBe('This is Rina, your daughter.');
    for (const lang of ['en', 'hi', 'as', 'lus']) {
      for (const right of [true, false]) expect(whoFeedback(lang, 'Aita', rina, right)).not.toMatch(/wrong|incorrect|galat|গলত|ভুল|गलत|dik lo/i);
    }
    expect(whoHint('en', rina)).toBe('This is your daughter.');
    expect(whoHint('en', rina)).not.toContain('Rina');
  });

  it('asks about the moment: Gemini\'s question for that photo when there is one, else one built from the caregiver\'s words', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    const ctx = ctxWith(log);
    const garden1 = poolFor(log).find(p => p.id === 'mem1')!;
    expect(photoQuestionFor(garden1, [], ctx, 'p1', 'now')).toMatchObject({
      source: 'rule', use: 'photo', text: 'Aita, this picture is from Morning tea in the garden. What was happening that day?'
    });
    const ai: PersonalQuestion = {
      id: 'ai-1', patient_id: 'p1', source: 'ai', status: 'approved', language: 'en', text: 'Aita, what did you and Rina talk about over tea in the garden?',
      hint: 'Maybe the mango tree.', reply: 'Lovely.', chips: ['Family', 'The garden', 'Tea'], topic: { kind: 'memory', ref: 'memory:mem1' }, gentle: true,
      model_id: 'm', prompt_version: 'questions-v2', created_at: '2026-10-22', reviewed_by: 'automatic-checks', reviewed_at: null, notes: [], use: 'photo'
    };
    expect(photoQuestionFor(garden1, [ai], ctx, 'p1', 'now')?.id).toBe('ai-1');
    expect(photoQuestionFor(garden1, [{ ...ai, status: 'retired' }], ctx, 'p1', 'now')?.source).toBe('rule');
    // a conversation question about the same topic is not used for the picture
    expect(photoQuestionFor(garden1, [{ ...ai, use: 'chat' }], ctx, 'p1', 'now')?.source).toBe('rule');
  });
});
