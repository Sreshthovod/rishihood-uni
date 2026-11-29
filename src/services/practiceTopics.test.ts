import { describe, it, expect } from 'vitest';
import { ActivityAttempt, ActivityLog, ActivitySession, AttemptOutcome, RecordedActivityType } from '../domain/activityLog';
import { PatientProfile } from '../types/sneha';
import { collectTopics } from '../shared/questions/context';
import { practiceTopics } from './practiceTopics';
import { questionContextFor, todayQuestions } from './questionService';

const profile: PatientProfile = {
  id: 'p1', name: 'Synthetic Patient', honorific: 'Aita', age: 78, gender: '', primaryLanguage: 'en', hometown: 'Jorhat', pastProfession: '',
  interests: [], favoriteMusic: [], favoriteFood: ['pitha'], favoriteFestivals: ['Bihu'], nostalgicMemories: [],
  routine: [{ id: 'r1', time: '07:00', activity: 'Wake up', category: 'wake', contextualPrompt: '' }, { id: 'r2', time: '07:30', activity: 'Morning tea', category: 'tea', contextualPrompt: '' }],
  familyMembers: [{ id: 'f1', name: 'Rina', relation: 'daughter', photoUrl: 'data:x' }], fontSizePreference: 'large', highContrastMode: false, voiceSpeed: 1,
  topicsToAvoid: ['hospital']
} as PatientProfile;

let n = 0;
/** One session of an activity on a day, with one item answered with the given first outcome. */
function play(log: ActivityLog, activity: RecordedActivityType, day: string, contentId: string, outcome: AttemptOutcome, extra: Partial<ActivityAttempt> = {}) {
  const sid = `s${++n}`;
  const at = `${day}T04:00:00.000Z`;
  log.sessions.push({ id: sid, patient_id: 'p1', activity_type: activity, difficulty: 1, language: 'en', started_at: at, ended_at: at, end_reason: 'completed' } as ActivitySession);
  log.attempts.push({
    id: `a${n}`, session_id: sid, patient_id: 'p1', item_index: 0, attempt_no: 1, content_id: contentId, difficulty: 1, outcome,
    response_ms: 3000, hints_used: 0, input_mode: 'tap', asr_confidence: null, responded_at: at, ...extra
  } as ActivityAttempt);
}
const summary = (log: ActivityLog, avoid: string[] = ['hospital']) =>
  practiceTopics({ log, patientId: 'p1', timeZone: 'Asia/Kolkata', topics: collectTopics(profile, []), topicsToAvoid: avoid });

describe('practice topics from every activity', () => {
  it('a wrong answer in each activity becomes a topic for the next session', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    play(log, 'photo_recall', '2026-10-20', 'f1', 'incorrect');
    play(log, 'routine_recall', '2026-10-21', 'r2', 'incorrect');
    play(log, 'object_recognition', '2026-10-22', 'obj-ne-tea-cup', 'incorrect');
    play(log, 'story_recall', '2026-10-22', 'story-ne-bihu#1', 'incorrect');
    play(log, 'pattern_sequence', '2026-10-22', 'seq-num-easy', 'incorrect');
    const s = summary(log);
    expect(s.practiceRefs).toEqual(['object:obj-ne-tea-cup', 'story:story-ne-bihu', 'routine:r2', 'family:f1']); // most recent first; patterns left out
    expect(s.extraTopics.map(t => [t.ref, t.kind, t.label])).toEqual([
      ['object:obj-ne-tea-cup', 'object', 'Clay & Ceramic Tea Cup'],
      ['story:story-ne-bihu', 'story', 'Rongali Bihu and the Blooming Kopou Phool']
    ]);
    expect(s.notes.find(x => x.ref === 'routine:r2')?.note).toBe('Daily Routine Orientation: needed practice on 1 of the last 1 day');
  });

  it('a clue counts as practice; caregiver help, skips, timeouts and speech not understood never do', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    play(log, 'routine_recall', '2026-10-21', 'r2', 'correct', { hints_used: 1 });
    play(log, 'photo_recall', '2026-10-21', 'f1', 'incorrect', { caregiver_assisted: true });
    play(log, 'object_recognition', '2026-10-21', 'obj-ne-tea-cup', 'skipped');
    play(log, 'object_recognition', '2026-10-21', 'obj-ne-umbrella', 'timeout');
    play(log, 'object_recognition', '2026-10-21', 'obj-ne-comb', 'recognition_failed');
    expect(summary(log).practiceRefs).toEqual(['routine:r2']);
  });

  it('a later right answer without a clue ends the practice', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    play(log, 'photo_recall', '2026-10-20', 'f1', 'incorrect');
    play(log, 'photo_recall', '2026-10-21', 'f1', 'correct');
    expect(summary(log).practiceRefs).toEqual([]);
  });

  it('drops a built-in item that touches a topic to avoid, and notes hold counts only', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    play(log, 'object_recognition', '2026-10-21', 'obj-ne-tea-cup', 'incorrect');
    play(log, 'object_recognition', '2026-10-22', 'obj-ne-tea-cup', 'incorrect');
    play(log, 'object_recognition', '2026-10-23', 'obj-ne-tea-cup', 'correct', { hints_used: 1 });
    expect(summary(log, ['tea cup']).practiceRefs).toEqual([]);
    const notes = summary(log).notes;
    expect(notes).toEqual([{ ref: 'object:obj-ne-tea-cup', note: 'Traditional Object Recognition: needed practice on 3 of the last 3 days' }]);
  });

  it('the next session asks about what was practised, up to two topics (one on a harder day)', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    play(log, 'routine_recall', '2026-10-22', 'r2', 'incorrect');
    play(log, 'object_recognition', '2026-10-22', 'obj-ne-umbrella', 'incorrect');
    play(log, 'photo_recall', '2026-10-21', 'f1', 'incorrect');
    const base = { profile, memoryBank: [], log, timeZone: 'Asia/Kolkata', today: '2026-10-23', bank: [], builtins: [], now: '2026-10-23T03:00:00.000Z' };
    const { chosen } = todayQuestions({ ...base, easierDay: false });
    expect(chosen.map(c => c.question.topic.ref)).toEqual(['object:obj-ne-umbrella', 'routine:r2']);
    expect(chosen[0].reason).toMatch(/practising \(Traditional Object Recognition: needed practice on 1 of the last 1 day\)/);
    expect(chosen[0].question.text).toBe('Aita, tell me about the Traditional Rain Umbrella at your home. How do you use it?');
    const easier = todayQuestions({ ...base, easierDay: true }).chosen;
    expect(easier.filter(c => /practising/.test(c.reason))).toHaveLength(1);
    expect(questionContextFor({ ...base, easierDay: false }).practiceNotes).toHaveLength(3);
  });
});
