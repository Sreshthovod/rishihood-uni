import { describe, it, expect, beforeEach } from 'vitest';
import { handleGenerateQuestions, QUESTION_GENERATIONS_PER_DAY } from './questions.js';
import { ApiRequest } from './http.js';
import { fakeAuth, MemoryStore } from './testing/memoryStore.js';
import { Deps } from './ports.js';
import { ModelClient } from '../src/shared/report/modelDraft.js';

let store: MemoryStore;
let deps: Deps;
let lastRequest: { system: string; user: string; temperature?: number } | null;

const context = {
  language: 'en', honorific: 'Aita',
  topics: [{ ref: 'family:f1', kind: 'family', label: 'Rina', detail: 'daughter' }, { ref: 'food:0', kind: 'food', label: 'pitha', detail: 'favourite food' }],
  topicsToAvoid: ['hospital'], practiceRefs: ['family:f1'], recentRefs: [], notUnderstoodRefs: [], easierDay: false
};
const body = (over: Record<string, unknown> = {}) => ({ consent: true, consent_version: 'v1', count: 3, context, ...over });
const call = (user: string | null, b: unknown = body()) => handleGenerateQuestions(
  { method: 'POST', headers: user ? { authorization: `Bearer token-${user}` } : {}, query: {}, body: b } as ApiRequest, deps);

const good = {
  questions: [
    { topic_ref: 'family:f1', text: 'Aita, what do you and Rina like to cook together?', hint: 'Maybe a festival dish.', reply: 'That sounds lovely, Aita.', chips: ['Pitha', 'Fish curry', 'Tea'], gentle: false },
    { topic_ref: 'food:0', text: 'Aita, do you remember who made pitha at home?', hint: 'h', reply: 'r', chips: ['a', 'b', 'c'], gentle: true }
  ]
};
const model = (fn: () => Promise<unknown>): ModelClient => ({
  modelId: 'gemini-test',
  generateJson: async req => { lastRequest = req; return fn(); }
});

beforeEach(() => {
  store = new MemoryStore();
  lastRequest = null;
  deps = { auth: fakeAuth, store, model: model(async () => good) };
});

describe('POST /api/questions/generate', () => {
  it('requires sign-in, consent and a valid, bounded context', async () => {
    expect((await call(null)).status).toBe(401);
    expect((await call('cg', body({ consent: false }))).status).toBe(400);
    expect((await call('cg', body({ consent_version: 'v0' }))).status).toBe(400);
    expect((await call('cg', body({ context: { ...context, photos: ['x'] } }))).status).toBe(400);
    expect((await call('cg', body({ count: 50 }))).status).toBe(400);
    expect(lastRequest).toBeNull();
  });

  it('returns checked suggestions, sends the prompt with some variety, and stores only counts', async () => {
    const res = await call('cg');
    expect(res.status).toBe(200);
    const b = res.body as { accepted: { text: string }[]; rejected: { reasons: string[] }[]; model_id: string; prompt_version: string };
    expect(b.accepted.map(q => q.text)).toEqual(['Aita, what do you and Rina like to cook together?']);
    expect(b.rejected[0].reasons).toEqual(['missing, empty or too long fields']); // one-letter hint; the good one is still kept
    expect(b).toMatchObject({ model_id: 'gemini-test', prompt_version: 'questions-v2' });
    expect(lastRequest!.temperature).toBe(0.7);
    expect(lastRequest!.system).toContain('hospital');
    expect(store.auditLog).toHaveLength(1);
    expect(store.auditLog[0]).toMatchObject({ actor_id: 'cg', patient_id: null, action: 'question_generate', meta: { model: 'gemini-test', accepted: 1, rejected: 1 } });
    expect(JSON.stringify(store.auditLog)).not.toContain('Rina');
  });

  it(`allows ${QUESTION_GENERATIONS_PER_DAY} a day per caregiver`, async () => {
    for (let i = 0; i < QUESTION_GENERATIONS_PER_DAY; i++) expect((await call('cg')).status).toBe(200);
    const blocked = await call('cg');
    expect(blocked).toMatchObject({ status: 429, body: { error: { code: 'daily_limit' } } });
    expect((await call('another-caregiver')).status).toBe(200);
  });

  it('503 without a model, 502 when the model fails or returns something unusable', async () => {
    deps.model = null;
    expect((await call('cg')).status).toBe(503);
    deps.model = model(async () => { throw new Error('model service answered HTTP 503'); });
    expect(await call('cg')).toMatchObject({ status: 502, body: { error: { code: 'model_failed' } } });
    deps.model = model(async () => ({ questions: 'nope' }));
    expect(await call('cg')).toMatchObject({ status: 502, body: { error: { code: 'model_unusable' } } });
  });

  it('takes practice reasons and photo descriptions (consent v3) and returns conversation and picture questions', async () => {
    deps = { auth: fakeAuth, store, model: model(async () => ({ questions: [
      { use: 'chat', topic_ref: 'food:0', text: 'Aita, how do you like your pitha made?', hint: 'Sweet or salty?', reply: 'Lovely.', chips: ['Sweet', 'Salty', 'Both'], gentle: true },
      { use: 'photo', topic_ref: 'family:f1', text: 'Aita, what did you and Rina do in the garden?', hint: 'Maybe tea.', reply: 'How nice.', chips: ['Tea', 'Talked', 'Walked'], gentle: true },
      { use: 'photo', topic_ref: 'food:0', text: 'Aita, what is happening in this picture of pitha?', hint: 'Look closely.', reply: 'Nice.', chips: ['a', 'b', 'c'], gentle: true }
    ] })) };
    const v2 = {
      ...context,
      practiceNotes: [{ ref: 'family:f1', note: 'Photo Recall: needed practice on 2 of the last 3 days' }],
      photos: [{ ref: 'family:f1', about: 'Rina (daughter); tea in the garden' }]
    };
    const res = await call('cg', body({ consent_version: 'v3', context: v2 }));
    expect(res.status).toBe(200);
    const b = res.body as { accepted: { use: string; topic_ref: string }[]; rejected: { reasons: string[] }[] };
    expect(b.accepted.map(q => [q.use, q.topic_ref])).toEqual([['chat', 'food:0'], ['photo', 'family:f1']]);
    expect(b.rejected[0].reasons).toContain('not about one of the photos');
    expect(lastRequest!.user).toContain('needed practice on 2 of the last 3 days');
    expect(lastRequest!.user).toContain('tea in the garden');
    expect(lastRequest!.system).toContain('never say they got something wrong');
    // free text in a note or an over-long description is refused
    expect((await call('cg', body({ consent_version: 'v2', context: { ...v2, practiceNotes: [{ ref: 'x', note: 'n'.repeat(101) }] } }))).status).toBe(400);
    expect((await call('cg', body({ consent_version: 'v2', context: { ...v2, photos: [{ ref: 'x', about: 'a'.repeat(161) }] } }))).status).toBe(400);
  });
});
