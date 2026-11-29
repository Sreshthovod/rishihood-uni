import { describe, it, expect, beforeEach } from 'vitest';
import { handleCreatePatient, handleMe, handlePatient, handlePull, handlePush, PULL_PAGE_SIZE } from './handlers.js';
import { ApiRequest } from './http.js';
import { fakeAuth, MemoryStore } from './testing/memoryStore.js';
import { Deps } from './ports.js';
import type { PatientProfileData } from '../src/shared/schemas.js';

const PATIENT = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const ATTEMPT = '33333333-3333-4333-8333-333333333333';
const uuidN = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const profile: PatientProfileData = {
  name: 'Test Patient', honorific: '', age: 70, gender: '', primaryLanguage: 'as', hometown: '', pastProfession: '',
  interests: [], favoriteMusic: [], favoriteFood: [], favoriteFestivals: [], nostalgicMemories: [],
  familyMembers: [], routine: [], fontSizePreference: 'large', highContrastMode: false, voiceSpeed: 0.95
};

const session = (over: Record<string, unknown> = {}) => ({
  id: SESSION, patient_id: PATIENT, activity_type: 'photo_recall', difficulty: 1, language: 'as',
  started_at: '2026-10-22T04:00:00.000Z', ended_at: null, end_reason: null, ...over
});

const attempt = (over: Record<string, unknown> = {}) => ({
  id: ATTEMPT, session_id: SESSION, patient_id: PATIENT, item_index: 0, attempt_no: 1, content_id: 'lamp', difficulty: 1,
  outcome: 'correct', response_ms: 2100, hints_used: 0, input_mode: 'tap', asr_confidence: null,
  responded_at: '2026-10-22T04:00:05.000Z', ...over
});

let store: MemoryStore;
let deps: Deps;

const req = (over: Partial<ApiRequest> & { user?: string }): ApiRequest => ({
  method: 'GET',
  headers: over.user ? { authorization: `Bearer token-${over.user}` } : {},
  query: {},
  body: undefined,
  ...over
});

beforeEach(async () => {
  store = new MemoryStore();
  deps = { auth: fakeAuth, store };
  await store.createPatient(PATIENT, profile, 'owner-1');
  store.addMember(PATIENT, 'carer-1', 'caregiver');
  store.addMember(PATIENT, 'doctor-1', 'clinician_viewer');
});

describe('authentication and authorization', () => {
  it('rejects requests without a valid token', async () => {
    expect((await handleMe(req({}), deps)).status).toBe(401);
    expect((await handleMe(req({ headers: { authorization: 'Bearer nope' } }), deps)).status).toBe(401);
  });

  it('hides patients from non-members with 404', async () => {
    const res = await handlePatient(req({ user: 'stranger', query: { id: PATIENT } }), deps);
    expect(res.status).toBe(404);
  });

  it('lets a clinician read but not write', async () => {
    expect((await handlePatient(req({ user: 'doctor-1', query: { id: PATIENT } }), deps)).status).toBe(200);
    const write = await handlePatient(req({ user: 'doctor-1', method: 'PATCH', query: { id: PATIENT }, body: { base_version: 1, profile } }), deps);
    expect(write.status).toBe(403);
    const push = await handlePush(req({ user: 'doctor-1', method: 'POST', body: { patient_id: PATIENT, items: [{ entity: 'activity_session', data: session() }] } }), deps);
    expect(push.status).toBe(403);
  });

  it('rejects unsupported methods', async () => {
    expect((await handleMe(req({ user: 'owner-1', method: 'DELETE' }), deps)).status).toBe(405);
  });
});

describe('patients', () => {
  it('lists the patients a user belongs to with their role', async () => {
    const res = await handleMe(req({ user: 'carer-1' }), deps);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ user: { id: 'carer-1' }, patients: [{ id: PATIENT, role: 'caregiver', version: 1 }] });
  });

  it('creates a patient owned by the caller, audited, and refuses duplicate ids', async () => {
    const id = uuidN(5);
    const res = await handleCreatePatient(req({ user: 'new-user', method: 'POST', body: { id, profile } }), deps);
    expect(res.status).toBe(201);
    expect(await store.getRole(id, 'new-user')).toBe('owner');
    expect(store.auditLog.at(-1)).toMatchObject({ action: 'create', entity: 'patient', entity_id: id });
    expect((await handleCreatePatient(req({ user: 'new-user', method: 'POST', body: { id, profile } }), deps)).status).toBe(409);
  });

  it('validates input and returns field-level details', async () => {
    const res = await handleCreatePatient(req({ user: 'u', method: 'POST', body: { id: 'not-a-uuid', profile: { ...profile, name: '' } } }), deps);
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'validation_failed' } });
    const paths = (res.body as { error: { details: { path: string }[] } }).error.details.map(d => d.path);
    expect(paths).toEqual(expect.arrayContaining(['id', 'profile.name']));
  });

  it('refuses embedded data: images in the profile', async () => {
    const withPhoto = { ...profile, familyMembers: [{ id: 'f1', name: 'A', relation: 'Son', photoUrl: 'data:image/png;base64,AAAA' }] };
    const res = await handlePatient(req({ user: 'owner-1', method: 'PATCH', query: { id: PATIENT }, body: { base_version: 1, profile: withPhoto } }), deps);
    expect(res.status).toBe(400);
  });

  it('applies optimistic concurrency on profile updates', async () => {
    const first = await handlePatient(req({ user: 'carer-1', method: 'PATCH', query: { id: PATIENT }, body: { base_version: 1, profile: { ...profile, honorific: 'Deuta' } } }), deps);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ patient: { version: 2 } });

    const stale = await handlePatient(req({ user: 'owner-1', method: 'PATCH', query: { id: PATIENT }, body: { base_version: 1, profile } }), deps);
    expect(stale.status).toBe(409);
    expect(stale.body).toMatchObject({ error: { code: 'version_conflict', details: { current: { version: 2, profile: { honorific: 'Deuta' } } } } });
  });
});

describe('sync push', () => {
  const push = (items: unknown[], user = 'carer-1') =>
    handlePush(req({ user, method: 'POST', body: { patient_id: PATIENT, items } }), deps);
  const statuses = (res: { body: unknown }) => (res.body as { results: { status: string }[] }).results.map(r => r.status);

  it('applies a session and its attempts in order and is idempotent', async () => {
    const items = [{ entity: 'activity_session', data: session() }, { entity: 'activity_attempt', data: attempt() }];
    expect(statuses(await push(items))).toEqual(['applied', 'applied']);
    expect(statuses(await push(items))).toEqual(['duplicate', 'duplicate']);
    expect(store.attempts.size).toBe(1);
    expect(store.auditLog.filter(a => a.action === 'sync_push')).toHaveLength(1);
  });

  it('allows a session to be closed once, and reports conflicting changes', async () => {
    await push([{ entity: 'activity_session', data: session() }]);
    const closed = session({ ended_at: '2026-10-22T04:05:00.000Z', end_reason: 'completed' });
    expect(statuses(await push([{ entity: 'activity_session', data: closed }]))).toEqual(['applied']);
    expect(store.sessions.get(SESSION)?.end_reason).toBe('completed');

    const reclosed = session({ ended_at: '2026-10-22T04:06:00.000Z', end_reason: 'abandoned' });
    const res = await push([{ entity: 'activity_session', data: reclosed }]);
    expect(statuses(res)).toEqual(['conflict']);
    expect(res.body).toMatchObject({ results: [{ server: { end_reason: 'completed' } }] });
  });

  it('treats equal instants in different ISO formats as duplicates', async () => {
    await push([{ entity: 'activity_session', data: session() }, { entity: 'activity_attempt', data: attempt() }]);
    const reformatted = attempt({ responded_at: '2026-10-22T09:30:05.000+05:30' });
    expect(statuses(await push([{ entity: 'activity_attempt', data: reformatted }]))).toEqual(['duplicate']);
  });

  it('rejects attempts without a session and records for another patient', async () => {
    const other = '44444444-4444-4444-8444-444444444444';
    const res = await push([
      { entity: 'activity_attempt', data: attempt() },
      { entity: 'activity_session', data: session({ id: uuidN(9), patient_id: other }) }
    ]);
    expect(res.body).toMatchObject({ results: [
      { status: 'rejected', code: 'session_missing' },
      { status: 'rejected', code: 'patient_mismatch' }
    ] });
  });

  it('caps batch size', async () => {
    const items = Array.from({ length: 101 }, (_, i) => ({ entity: 'activity_session', data: session({ id: uuidN(i) }) }));
    expect((await push(items)).status).toBe(400);
  });

  it('never accepts demo patient data', async () => {
    store.patients.set(PATIENT, { ...store.patients.get(PATIENT)!, is_demo: true });
    expect((await push([{ entity: 'activity_session', data: session() }])).status).toBe(422);
  });
});

describe('sync pull', () => {
  const pull = (since?: string, user = 'doctor-1') =>
    handlePull(req({ user, query: { patient_id: PATIENT, ...(since ? { since } : {}) } }), deps);

  it('returns changes after the cursor and nothing new on the next call', async () => {
    await handlePush(req({ user: 'carer-1', method: 'POST', body: { patient_id: PATIENT, items: [
      { entity: 'activity_session', data: session() }, { entity: 'activity_attempt', data: attempt() }
    ] } }), deps);

    const first = await pull();
    expect(first.status).toBe(200);
    const body = first.body as { patient: unknown; sessions: unknown[]; attempts: { id: string }[]; cursor: string; has_more: boolean };
    expect(body.patient).toMatchObject({ id: PATIENT });
    expect(body.sessions).toHaveLength(1);
    expect(body.attempts[0]).not.toHaveProperty('change_seq');
    expect(body.has_more).toBe(false);

    const second = (await pull(body.cursor)).body as typeof body;
    expect(second).toMatchObject({ patient: null, sessions: [], attempts: [], cursor: body.cursor });
  });

  it('pages without skipping rows when a table fills its page', async () => {
    const sessions = Array.from({ length: PULL_PAGE_SIZE + 20 }, (_, i) => session({ id: uuidN(i) }));
    for (let i = 0; i < sessions.length; i += 100) {
      await handlePush(req({ user: 'carer-1', method: 'POST', body: { patient_id: PATIENT, items: sessions.slice(i, i + 100).map(data => ({ entity: 'activity_session', data })) } }), deps);
    }
    const seen = new Set<string>();
    let cursor: string | undefined;
    for (let page = 0; page < 5; page++) {
      const body = (await pull(cursor)).body as { sessions: { id: string }[]; cursor: string; has_more: boolean };
      body.sessions.forEach(s => seen.add(s.id));
      cursor = body.cursor;
      if (!body.has_more) break;
    }
    expect(seen.size).toBe(sessions.length);
  });

  it('rejects a malformed cursor', async () => {
    expect((await pull('abc')).status).toBe(400);
  });
});
