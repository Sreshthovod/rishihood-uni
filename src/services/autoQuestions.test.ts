import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SnehaDB } from '../data/repo/db';
import { createDexieQuestionRepository, QuestionRepository } from '../data/repo/questionRepository';
import { PatientProfile } from '../types/sneha';
import { QuestionContext } from '../shared/questions/types';
import { AUTO_RUNS_PER_DAY, AutoDeps, ensureFreshQuestions } from './autoQuestions';
import { giveConsent, questionContextFor } from './questionService';

let db: SnehaDB;
let repo: QuestionRepository;
let n = 0;
beforeEach(() => { db = new SnehaDB(`auto-question-test-${++n}`); repo = createDexieQuestionRepository(db); });
afterEach(async () => { await db.delete(); });

const profile = {
  id: 'p1', name: 'Synthetic Patient', honorific: 'Aita', age: 78, gender: '', primaryLanguage: 'en', hometown: 'Jorhat', pastProfession: '',
  interests: [], favoriteMusic: [], favoriteFood: ['pitha'], favoriteFestivals: [], nostalgicMemories: [], routine: [],
  familyMembers: [{ id: 'f1', name: 'Rina', relation: 'daughter', photoUrl: 'data:x', favoriteSharedMemory: 'tea in the garden' }],
  fontSizePreference: 'large', highContrastMode: false, voiceSpeed: 1, topicsToAvoid: []
} as unknown as PatientProfile;
const baseCtx = (): QuestionContext => questionContextFor({ profile, memoryBank: [], log: { sessions: [], attempts: [] }, timeZone: 'Asia/Kolkata', bank: [], easierDay: false });

let calls = 0;
let sent: { ctx: QuestionContext; version: string }[] = [];
const output = [
  { use: 'chat', topic_ref: 'food:0', text: 'Aita, how do you like your pitha made?', hint: 'Sweet or salty?', reply: 'Lovely.', chips: ['Sweet', 'Salty', 'Both'], gentle: true },
  { use: 'photo', topic_ref: 'family:f1', text: 'Aita, what did you and Rina do in the garden?', hint: 'Maybe tea.', reply: 'How nice.', chips: ['Had tea', 'Talked', 'Walked'], gentle: true },
  { use: 'chat', topic_ref: 'food:0', text: 'Aita, do you remember your pitha?', hint: 'h', reply: 'r', chips: ['a', 'b', 'c'], gentle: true }
];
let ids = 0;
const deps = (over: Partial<AutoDeps> = {}): AutoDeps => ({
  repo, online: () => true, newId: () => `q-${++ids}`, now: () => '2026-10-23T03:00:00.000Z',
  generate: async (ctx, _count, version) => { calls++; sent.push({ ctx, version }); return { accepted: output, rejected: [], model_id: 'gemini-test', prompt_version: 'questions-v2' }; },
  ...over
});
const run = (d = deps(), ctx = baseCtx(), today = '2026-10-23', askedIds = new Set<string>()) =>
  ensureFreshQuestions(d, { patientId: 'p1', ctx, today, askedIds });
beforeEach(() => { calls = 0; sent = []; });

describe('automatic Gemini questions', () => {
  it('run only with the new consent, signed in, online and with something to talk about', async () => {
    expect(await run()).toEqual({ ran: false, reason: 'no_consent' });
    await repo.setConsent({ patient_id: 'p1', statement_version: 'v1', given_by: 'c', at: 'x' }, 'p1');
    expect(await run()).toEqual({ ran: false, reason: 'needs_new_consent' });
    // v2 promised safety checks that no longer filter Gemini's wording: agree again first
    await repo.setConsent({ patient_id: 'p1', statement_version: 'v2', given_by: 'c', at: 'x' }, 'p1');
    expect(await run()).toEqual({ ran: false, reason: 'needs_new_consent' });
    await giveConsent(repo, 'p1', 'caregiver-1', 'x');
    expect(await run(deps({ generate: null }))).toEqual({ ran: false, reason: 'signed_out' });
    expect(await run(deps({ online: () => false }))).toEqual({ ran: false, reason: 'offline' });
    expect(await run(deps(), { ...baseCtx(), topics: [] })).toEqual({ ran: false, reason: 'no_topics' });
    expect(calls).toBe(0);
  });

  it('save conversation and picture questions ready to ask (no approval); incomplete ones are dropped', async () => {
    await giveConsent(repo, 'p1', 'caregiver-1', 'x');
    expect(await run()).toEqual({ ran: true, accepted: 2, dropped: 1 });
    expect(sent[0].version).toBe('v3');
    expect(sent[0].ctx.photos).toEqual([{ ref: 'family:f1', about: 'Rina (daughter); tea in the garden' }]);
    const saved = await repo.listQuestions('p1');
    expect(saved.map(q => [q.use, q.status, q.reviewed_by])).toEqual([
      ['chat', 'approved', 'automatic-checks'], ['photo', 'approved', 'automatic-checks']
    ]);
    expect((await repo.getAutoState('p1'))?.lastRun).toMatchObject({ accepted: 2, dropped: 1, error: null });
  });

  it('ask again only when something changed (a new mistake to practise) or on a new day, at most 4 times a day', async () => {
    await giveConsent(repo, 'p1', 'caregiver-1', 'x');
    await run();
    expect(await run()).toEqual({ ran: false, reason: 'up_to_date' });
    await run(deps(), { ...baseCtx(), practiceRefs: ['food:0'] });
    expect(calls).toBe(2);
    for (let i = 0; i < 5; i++) await run(deps(), { ...baseCtx(), practiceRefs: [`x${i}`] });
    expect(calls).toBe(AUTO_RUNS_PER_DAY);
    expect(await run(deps(), { ...baseCtx(), practiceRefs: ['new'] })).toEqual({ ran: false, reason: 'daily_limit' });
    expect((await run(deps(), baseCtx(), '2026-10-24')).ran).toBe(true);
  });

  it('the caregiver\'s "Make new questions now" always asks, even when nothing changed or after 4 runs', async () => {
    await giveConsent(repo, 'p1', 'caregiver-1', 'x');
    await run();
    expect(await run()).toEqual({ ran: false, reason: 'up_to_date' });
    const forced = await ensureFreshQuestions(deps(), { patientId: 'p1', ctx: baseCtx(), today: '2026-10-23', askedIds: new Set(), force: true });
    expect(forced.ran).toBe(true);
    expect(calls).toBe(2);
  });

  it('a failure changes nothing: earlier questions stay and the reason is kept for the caregiver', async () => {
    await giveConsent(repo, 'p1', 'caregiver-1', 'x');
    await run();
    const before = await repo.listQuestions('p1');
    const res = await run(deps({ generate: async () => { throw new Error('503 overloaded'); } }), { ...baseCtx(), practiceRefs: ['food:0'] });
    expect(res).toMatchObject({ ran: false, reason: 'failed' });
    expect(await repo.listQuestions('p1')).toEqual(before);
    expect((await repo.getAutoState('p1'))?.lastRun?.error).toBe('503 overloaded');
  });

  it('retire automatic questions never asked within 14 days; asked ones and caregiver choices stay', async () => {
    await giveConsent(repo, 'p1', 'caregiver-1', 'x');
    await run(deps({ now: () => '2026-10-01T03:00:00.000Z' }), baseCtx(), '2026-10-01');
    const [asked, unasked] = await repo.listQuestions('p1');
    await run(deps({ generate: async () => ({ accepted: [], rejected: [], model_id: 'm', prompt_version: 'v' }) }), baseCtx(), '2026-10-23', new Set([asked.id]));
    const after = new Map((await repo.listQuestions('p1')).map(q => [q.id, q.status]));
    expect(after.get(asked.id)).toBe('approved');
    expect(after.get(unasked.id)).toBe('retired');
  });
});
