import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SnehaDB } from '../data/repo/db';
import { createDexieQuestionRepository, QuestionRepository } from '../data/repo/questionRepository';
import { editQuestion, generateWithGemini, giveConsent, QuestionError, questionContextFor, reviewQuestion, todayQuestions, TodayInputs, withdrawConsent } from './questionService';
import { PatientProfile } from '../types/sneha';
import { PersonalQuestion } from '../shared/questions/types';

let db: SnehaDB;
let repo: QuestionRepository;
let n = 0;
beforeEach(() => { db = new SnehaDB(`question-test-${++n}`); repo = createDexieQuestionRepository(db); });
afterEach(async () => { await db.delete(); });

const profile: PatientProfile = {
  id: 'p1', name: 'Synthetic Patient', honorific: 'Aita', age: 78, gender: '', primaryLanguage: 'en', hometown: 'Jorhat', pastProfession: '',
  interests: [], favoriteMusic: [], favoriteFood: ['pitha'], favoriteFestivals: ['Bihu'], nostalgicMemories: [], routine: [],
  familyMembers: [{ id: 'f1', name: 'Rina', relation: 'daughter', photoUrl: '' }], fontSizePreference: 'large', highContrastMode: false, voiceSpeed: 1,
  topicsToAvoid: ['hospital']
};
const inputs = (bank: PersonalQuestion[], over: Partial<TodayInputs> = {}): TodayInputs => ({
  profile, memoryBank: [], log: { sessions: [], attempts: [] }, timeZone: 'Asia/Kolkata', today: '2026-10-23', easierDay: false,
  bank, builtins: [], now: '2026-10-23T03:00:00.000Z', ...over
});
const ctx = questionContextFor(inputs([]));
let ids = 0;
const generated = (over: Record<string, unknown> = {}) => ({
  topic_ref: 'family:f1', text: 'Aita, what do you and Rina like to cook together?', hint: 'Maybe a festival dish.',
  reply: 'That sounds lovely, Aita.', chips: ['Pitha', 'Fish curry', 'Tea'], gentle: true, ...over
});
const deps = (accepted: unknown[]) => ({
  repo, newId: () => `q-${++ids}`, now: () => '2026-10-23T03:00:00.000Z',
  generate: async () => ({ accepted, rejected: [], model_id: 'gemini-test', prompt_version: 'questions-v2' })
});

describe('Gemini questions (automatic, no approval)', () => {
  it('need the caregiver\'s consent and a cloud account; withdrawing consent stops them', async () => {
    await expect(generateWithGemini(deps([generated()]), 'p1', ctx)).rejects.toThrow(/consent/);
    await giveConsent(repo, 'p1', 'caregiver-1', '2026-10-23T02:00:00.000Z');
    expect((await repo.getConsent('p1'))?.statement_version).toBe('v3');
    await expect(generateWithGemini({ ...deps([]), generate: null }, 'p1', ctx)).rejects.toThrow(/Sign in/);
    await withdrawConsent(repo, 'p1');
    await expect(generateWithGemini(deps([generated()]), 'p1', ctx)).rejects.toThrow(QuestionError);
  });

  it('are saved and asked straight away as Gemini wrote them; only a question about nothing given is dropped', async () => {
    await giveConsent(repo, 'p1', 'caregiver-1', 'now');
    const res = await generateWithGemini(deps([
      generated(), generated({ text: 'Aita, do you remember Rina at the hospital?' }), generated({ topic_ref: 'family:zz', text: 'Aita, tell me about Mohan.' })
    ]), 'p1', ctx);
    expect(res.added.map(q => q.text)).toEqual(['Aita, what do you and Rina like to cook together?', 'Aita, do you remember Rina at the hospital?']);
    expect(res.rejected[0].reasons).toEqual(['not about anything the caregiver entered']);
    const q = (await repo.listQuestions('p1')).find(x => x.text.includes('cook'))!;
    expect(q).toMatchObject({ status: 'approved', reviewed_by: 'automatic-checks', source: 'ai', use: 'chat', model_id: 'gemini-test', topic: { ref: 'family:f1', kind: 'family' } });

    const chosen = todayQuestions(inputs(await repo.listQuestions('p1'))).chosen;
    expect(chosen[0].question.source).toBe('ai');

    // the same wording is not stored twice
    expect((await generateWithGemini(deps([generated()]), 'p1', ctx)).added).toHaveLength(0);
  });

  it('older suggestions waiting for review are asked once they pass the checks again', async () => {
    const old: PersonalQuestion = {
      id: 'old-1', patient_id: 'p1', source: 'ai', status: 'suggested', language: 'en', text: 'Aita, how do you like your pitha made?', hint: 'Sweet or salty?',
      reply: 'Lovely.', chips: ['Sweet', 'Salty', 'Both'], topic: { kind: 'food', ref: 'food:0' }, gentle: true, model_id: 'm', prompt_version: 'questions-v1',
      created_at: 'x', reviewed_by: null, reviewed_at: null, notes: []
    };
    const bad = { ...old, id: 'old-2', text: 'Aita, do you remember your pitha?', topic: { kind: 'food' as const, ref: 'food:0' } };
    const ids = todayQuestions(inputs([old, bad])).chosen.map(c => c.question.id);
    expect(ids).toContain('old-1');
    expect(ids).not.toContain('old-2');
  });

  it('stopped questions are never asked', async () => {
    await giveConsent(repo, 'p1', 'caregiver-1', 'now');
    const { added } = await generateWithGemini(deps([generated(), generated({ topic_ref: 'food:0', text: 'Aita, how do you like your pitha made?' })]), 'p1', ctx);
    await reviewQuestion(repo, added[0], 'rejected', 'caregiver-1', 'later');
    await reviewQuestion(repo, added[1], 'retired', 'caregiver-1', 'later');
    const chosen = todayQuestions(inputs(await repo.listQuestions('p1'))).chosen;
    expect(chosen.every(c => c.question.source === 'rule')).toBe(true);
  });

  it('picture questions are kept for the picture step, never asked in the conversation', async () => {
    await giveConsent(repo, 'p1', 'caregiver-1', 'now');
    const photoCtx = { ...ctx, photos: [{ ref: 'family:f1', about: 'Rina (daughter); tea in the garden' }] };
    const { added } = await generateWithGemini(deps([generated({ use: 'photo', text: 'Aita, what did you and Rina do in the garden?' })]), 'p1', photoCtx);
    expect(added[0]).toMatchObject({ use: 'photo', status: 'approved' });
    const chosen = todayQuestions(inputs(await repo.listQuestions('p1'))).chosen;
    expect(chosen.map(c => c.question.id)).not.toContain(added[0].id);
  });

  it('a caregiver edit counts as approved (only empty or over-long wording is refused)', async () => {
    await giveConsent(repo, 'p1', 'caregiver-1', 'now');
    const { added } = await generateWithGemini(deps([generated()]), 'p1', ctx);
    await expect(editQuestion(repo, added[0], { text: '', hint: 'h' }, ctx, 'caregiver-1', 'later')).rejects.toThrow(/cannot be used/);
    const edited = await editQuestion(repo, added[0], { text: 'Aita, what does Rina cook for Bihu?', hint: 'Maybe pitha.' }, ctx, 'caregiver-1', 'later');
    expect(edited).toMatchObject({ status: 'approved', text: 'Aita, what does Rina cook for Bihu?', reviewed_by: 'caregiver-1' });
  });
});

describe('today\'s questions from recent performance', () => {
  it('a person whose photo needed a clue gets the first question', () => {
    const log = {
      sessions: [{ id: 's1', patient_id: 'p1', activity_type: 'photo_recall' as const, difficulty: 1, language: 'en', started_at: '2026-10-22T04:00:00.000Z', ended_at: null, end_reason: 'completed' as const }],
      attempts: [{ id: 'a1', session_id: 's1', patient_id: 'p1', item_index: 0, attempt_no: 1, content_id: 'f1', difficulty: 1, outcome: 'correct' as const, response_ms: 4000, hints_used: 1, input_mode: 'tap' as const, asr_confidence: null, responded_at: '2026-10-22T04:01:00.000Z' }]
    };
    const { ctx: c, chosen } = todayQuestions(inputs([], { log }));
    expect(c.practiceRefs).toEqual(['family:f1']);
    expect(chosen[0]).toMatchObject({ question: { topic: { ref: 'family:f1' } }, reason: expect.stringMatching(/practising/) });
  });

  it('freshly made Gemini questions replace today\'s older ones, even on topics talked about before', async () => {
    const asked = (id: string, day: string) => ({
      sessions: [{ id: `s-${id}`, patient_id: 'p1', activity_type: 'conversation' as const, difficulty: 1, language: 'en', started_at: `${day}T04:00:00.000Z`, ended_at: null, end_reason: 'completed' as const }],
      attempts: [{ id: `a-${id}`, session_id: `s-${id}`, patient_id: 'p1', item_index: 0, attempt_no: 1, content_id: id, difficulty: 1, outcome: 'unscorable' as const, response_ms: 4000, hints_used: 0, input_mode: 'tap' as const, asr_confidence: null, responded_at: `${day}T04:01:00.000Z` }]
    });
    // Rina was talked about yesterday with the rule-based question; the hometown never
    const log = asked('rule:family:f1:en', '2026-10-22');
    const before = todayQuestions(inputs([], { log })).chosen.map(c => c.question.id);
    expect(before[0]).not.toBe('rule:family:f1:en');
    await giveConsent(repo, 'p1', 'caregiver-1', 'now');
    const { added } = await generateWithGemini(deps([generated()]), 'p1', ctx);
    const after = todayQuestions(inputs(await repo.listQuestions('p1'), { log })).chosen;
    expect(after[0]).toMatchObject({ question: { id: added[0].id }, reason: 'New question from Gemini.' });
  });
});
