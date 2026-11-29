import { describe, it, expect, beforeEach } from 'vitest';
import { handleCreatePatient, handlePatient, handlePull, handlePush } from './handlers.js';
import { ApiRequest } from './http.js';
import { fakeAuth, MemoryStore } from './testing/memoryStore.js';
import { makeAttempt, makeMemory, makeObservation, makeSession, syntheticProfile } from './testing/factories.js';
import { Deps } from './ports.js';

const A = '11111111-1111-4111-8111-111111111111'; // patient of carer-a
const B = '22222222-2222-4222-8222-222222222222'; // patient of carer-b

let store: MemoryStore;
let deps: Deps;

const req = (user: string, over: Partial<ApiRequest>): ApiRequest => ({
  method: 'GET', headers: { authorization: `Bearer token-${user}` }, query: {}, body: undefined, ...over
});
const push = (user: string, patientId: string, items: unknown[]) =>
  handlePush(req(user, { method: 'POST', body: { patient_id: patientId, items } }), deps);
type Result = { status: string; code?: string; server?: unknown; version?: number };
const results = async (p: ReturnType<typeof push>) => ((await p).body as { results: Result[] }).results;

beforeEach(async () => {
  store = new MemoryStore();
  deps = { auth: fakeAuth, store };
  await store.createPatient(A, syntheticProfile(), 'carer-a');
  await store.createPatient(B, syntheticProfile({ name: 'Other Synthetic Patient' }), 'carer-b');
});

describe('cross-patient access by changing identifiers', () => {
  it('returns 404 for another patient on every patient-scoped route', async () => {
    const responses = await Promise.all([
      handlePatient(req('carer-a', { query: { id: B } }), deps),
      handlePatient(req('carer-a', { method: 'PATCH', query: { id: B }, body: { base_version: 1, profile: syntheticProfile() } }), deps),
      push('carer-a', B, [{ entity: 'observation', data: makeObservation(B) }]),
      handlePull(req('carer-a', { query: { patient_id: B } }), deps)
    ]);
    expect(responses.map(r => r.status)).toEqual([404, 404, 404, 404]);
    expect(store.observations.size).toBe(0);
  });

  it('rejects records for another patient inside an authorized batch', async () => {
    const r = await results(push('carer-a', A, [
      { entity: 'activity_session', data: makeSession(B) },
      { entity: 'observation', data: makeObservation(B) },
      { entity: 'memory', data: makeMemory(B), base_version: 0 }
    ]));
    expect(r.map(x => x.code)).toEqual(['patient_mismatch', 'patient_mismatch', 'patient_mismatch']);
  });

  it('never reveals another patient\'s record when its id is reused', async () => {
    const bSession = makeSession(B);
    const bAttempt = makeAttempt(bSession);
    const bObservation = makeObservation(B);
    const bMemory = makeMemory(B);
    await push('carer-b', B, [
      { entity: 'activity_session', data: bSession },
      { entity: 'activity_attempt', data: bAttempt },
      { entity: 'observation', data: bObservation },
      { entity: 'memory', data: bMemory, base_version: 0 }
    ]);

    const aSession = makeSession(A);
    const r = await results(push('carer-a', A, [
      { entity: 'activity_session', data: { ...bSession, patient_id: A } },
      { entity: 'activity_session', data: aSession },
      { entity: 'activity_attempt', data: { ...makeAttempt(aSession), id: bAttempt.id } },
      { entity: 'observation', data: { ...bObservation, patient_id: A } },
      { entity: 'memory', data: { ...bMemory, patient_id: A }, base_version: 1 }
    ]));
    expect(r.map(x => x.status)).toEqual(['rejected', 'applied', 'rejected', 'rejected', 'rejected']);
    expect(r.filter(x => x.status === 'rejected').every(x => x.code === 'id_conflict' && x.server === undefined)).toBe(true);
    expect(JSON.stringify(r)).not.toContain('Synthetic note');
  });

  it('rejects attempts that point at another patient\'s session', async () => {
    const bSession = makeSession(B);
    await push('carer-b', B, [{ entity: 'activity_session', data: bSession }]);
    const r = await results(push('carer-a', A, [{ entity: 'activity_attempt', data: { ...makeAttempt(bSession), patient_id: A } }]));
    expect(r[0]).toMatchObject({ status: 'rejected', code: 'session_missing' });
  });

  it('rejects corrections that point at another patient\'s observation', async () => {
    const bObservation = makeObservation(B);
    await push('carer-b', B, [{ entity: 'observation', data: bObservation }]);
    const correction = makeObservation(A, { kind: 'correction', supersedes_id: bObservation.id });
    const r = await results(push('carer-a', A, [{ entity: 'observation', data: correction }]));
    expect(r[0]).toMatchObject({ status: 'rejected', code: 'superseded_missing' });
  });

  it('rejects memories linked to another patient\'s media', async () => {
    const media = '33333333-3333-4333-8333-333333333333';
    store.media.set(media, B);
    const r = await results(push('carer-a', A, [{ entity: 'memory', data: makeMemory(A, { media_id: media }), base_version: 0 }]));
    expect(r[0]).toMatchObject({ status: 'rejected', code: 'media_missing' });
  });
});

describe('observations', () => {
  it('records the author from the token, not the client, and dedupes retries', async () => {
    const obs = makeObservation(A);
    expect((await results(push('carer-a', A, [{ entity: 'observation', data: obs }])))[0].status).toBe('applied');
    expect((await results(push('carer-a', A, [{ entity: 'observation', data: obs }])))[0].status).toBe('duplicate');
    expect(store.observations.get(obs.id)?.author_id).toBe('carer-a');
  });

  it('accepts a correction in the same batch as the original and refuses edits in place', async () => {
    const original = makeObservation(A);
    const correction = makeObservation(A, { kind: 'correction', supersedes_id: original.id, note: 'Synthetic: slept well after all.' });
    const r = await results(push('carer-a', A, [{ entity: 'observation', data: original }, { entity: 'observation', data: correction }]));
    expect(r.map(x => x.status)).toEqual(['applied', 'applied']);

    const edited = await results(push('carer-a', A, [{ entity: 'observation', data: { ...original, note: 'changed' } }]));
    expect(edited[0].status).toBe('conflict');
  });

  it('validates the original/correction rule', async () => {
    const bad = makeObservation(A, { kind: 'correction', supersedes_id: null });
    expect((await push('carer-a', A, [{ entity: 'observation', data: bad }])).status).toBe(400);
  });
});

describe('memories', () => {
  it('creates, updates with the right base version, treats retries as duplicates and reports conflicts', async () => {
    const memory = makeMemory(A);
    expect((await results(push('carer-a', A, [{ entity: 'memory', data: memory, base_version: 0 }])))[0]).toMatchObject({ status: 'applied', version: 1 });

    const edit = { ...memory, title: 'Synthetic tea garden at dawn' };
    expect((await results(push('carer-a', A, [{ entity: 'memory', data: edit, base_version: 1 }])))[0]).toMatchObject({ status: 'applied', version: 2 });
    expect((await results(push('carer-a', A, [{ entity: 'memory', data: edit, base_version: 1 }])))[0]).toMatchObject({ status: 'duplicate', version: 2 });

    const stale = await results(push('carer-a', A, [{ entity: 'memory', data: { ...memory, title: 'Other device edit' }, base_version: 1 }]));
    expect(stale[0]).toMatchObject({ status: 'conflict', server: { title: 'Synthetic tea garden at dawn', version: 2 } });
  });

  it('requires a reason when a memory is excluded, and rejects updates to unknown memories', async () => {
    expect((await push('carer-a', A, [{ entity: 'memory', data: makeMemory(A, { excluded: true }), base_version: 0 }])).status).toBe(400);
    const r = await results(push('carer-a', A, [{ entity: 'memory', data: makeMemory(A), base_version: 3 }]));
    expect(r[0]).toMatchObject({ status: 'rejected', code: 'memory_missing' });
  });

  it('are included in pull with their version', async () => {
    const memory = makeMemory(A);
    await push('carer-a', A, [{ entity: 'memory', data: memory, base_version: 0 }, { entity: 'observation', data: makeObservation(A) }]);
    const body = (await handlePull(req('carer-a', { query: { patient_id: A } }), deps)).body as { memories: { id: string; version: number }[]; observations: unknown[] };
    expect(body.memories).toEqual([expect.objectContaining({ id: memory.id, version: 1 })]);
    expect(body.observations).toHaveLength(1);
  });
});

describe('patient time zone', () => {
  it('stores a valid IANA time zone and rejects unknown ones', async () => {
    const id = '44444444-4444-4444-8444-444444444444';
    const created = await handleCreatePatient(req('carer-a', { method: 'POST', body: { id, profile: syntheticProfile(), time_zone: 'Asia/Kolkata' } }), deps);
    expect(created.body).toMatchObject({ patient: { time_zone: 'Asia/Kolkata' } });
    const bad = await handleCreatePatient(req('carer-a', { method: 'POST', body: { id: '55555555-5555-4555-8555-555555555555', profile: syntheticProfile(), time_zone: 'Mars/Olympus' } }), deps);
    expect(bad.status).toBe(400);
  });
});

describe('error responses', () => {
  it('never echo internal error details such as tokens', async () => {
    const failing: Deps = { auth: fakeAuth, store: { ...store, getRole: async () => { throw new Error('db failed for token-secret-123'); } } as unknown as MemoryStore };
    const res = await handlePull(req('carer-a', { query: { patient_id: A } }), failing);
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });
});
