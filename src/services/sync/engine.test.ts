import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SnehaDB } from '../../data/repo/db';
import { createDexieSyncStore } from '../../data/repo/syncRepository';
import { createApiClient } from '../cloud/apiClient';
import { createSyncRunner, resolveMemoryConflict, resolveProfileConflict, SyncDeps, SyncSnapshot, syncOnce } from './engine';
import { cloudId } from './mappers';
import { handleCreatePatient, handleMe, handlePatient, handlePull, handlePush } from '../../../server/handlers';
import { fakeAuth, MemoryStore } from '../../../server/testing/memoryStore';
import type { ApiRequest, ApiResponse } from '../../../server/http';
import { ActivityAttempt, ActivitySession } from '../../domain/activityLog';
import { MemoryRecord } from '../../domain/memoryBank';
import { PatientProfile } from '../../types/sneha';
import { CaregiverObservation } from '../../types/workflow';

// ── A fake network that runs the real server handlers on an in-memory database ──
type Handler = (req: ApiRequest, deps: { auth: typeof fakeAuth; store: MemoryStore }) => Promise<ApiResponse>;
const ROUTES: [RegExp, Handler, string[]][] = [
  [/^\/api\/me$/, handleMe, []],
  [/^\/api\/patients$/, handleCreatePatient, []],
  [/^\/api\/patients\/([^/]+)$/, handlePatient, ['id']],
  [/^\/api\/sync\/push$/, handlePush, []],
  [/^\/api\/sync\/pull$/, handlePull, []]
];
let server: MemoryStore;
let network: 'up' | 'down' = 'up';
/** Number of push requests that reach the server and are processed, but whose answer is lost on the way back. */
let dropPushAnswers = 0;
let serverClockOffsetMs = 0;
const fakeFetch = (async (input: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) => {
  if (network === 'down') throw new TypeError('Failed to fetch');
  const url = new URL(input, 'http://local');
  const match = ROUTES.map(([re, h, names]) => [url.pathname.match(re), h, names] as const).find(([m]) => m);
  if (!match) return { ok: false, status: 404, json: async () => ({}), headers: new Map() };
  const [m, handler, names] = match;
  const query: Record<string, string> = Object.fromEntries(url.searchParams);
  names.forEach((n, i) => (query[n] = decodeURIComponent(m![i + 1])));
  const res = await handler({ method: init.method ?? 'GET', headers: { authorization: init.headers?.Authorization }, query, body: init.body ? JSON.parse(init.body) : undefined }, { auth: fakeAuth, store: server });
  if (url.pathname === '/api/sync/push' && dropPushAnswers > 0) { dropPushAnswers--; throw new TypeError('Failed to fetch'); }
  const date = new Date(Date.now() + serverClockOffsetMs).toUTCString();
  return { ok: res.status < 400, status: res.status, json: async () => res.body, headers: { get: (h: string) => (h.toLowerCase() === 'date' ? date : null) } };
}) as unknown as typeof fetch;

let skew: number | null = null;
const apiFor = (user: string) => createApiClient({
  getAccessToken: async () => `token-${user}`, fetch: fakeFetch,
  onServerTime: (serverMs, deviceMs) => { skew = deviceMs - serverMs; }
});

// ── A device ──
const PATIENT = '11111111-1111-4111-8111-111111111111';
let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const baseProfile = (): PatientProfile => ({
  id: PATIENT, name: 'Synthetic Patient', honorific: 'Aita', age: 78, gender: '', primaryLanguage: 'en', hometown: 'Jorhat',
  pastProfession: '', interests: [], favoriteMusic: [], favoriteFood: [], favoriteFestivals: [], nostalgicMemories: [],
  familyMembers: [{ id: 'f1', name: 'Rina', relation: 'daughter', photoUrl: 'data:image/png;base64,AAAA', photoMediaId: 'media-1' }],
  routine: [], fontSizePreference: 'large', highContrastMode: false, voiceSpeed: 0.95, timeZone: 'Asia/Kolkata'
});

interface Device { db: SnehaDB; snap: SyncSnapshot; deps: (online?: boolean, user?: string | null) => SyncDeps }
let devices: SnehaDB[] = [];
function device(): Device {
  const db = new SnehaDB(`sync-test-${++n}`);
  devices.push(db);
  const snap: SyncSnapshot = { profile: baseProfile(), log: { sessions: [], attempts: [] }, observations: [], memories: [], patientSessionActive: false };
  const upsert = <T extends { id: string }>(list: T[], items: T[]) => { for (const x of items) { const i = list.findIndex(y => y.id === x.id); if (i >= 0) list[i] = x; else list.push(x); } };
  const store = createDexieSyncStore(db);
  return {
    db, snap,
    deps: (online = true, user: string | null = 'carer-1') => ({
      api: user ? apiFor(user) : null, store, online, now: () => new Date().toISOString(), clockSkewMs: () => skew,
      sink: {
        addSessions: async s => upsert(snap.log.sessions, s),
        addAttempts: async a => upsert(snap.log.attempts, a),
        addObservations: async o => { snap.observations.push(...o); },
        putMemories: async m => upsert(snap.memories, m),
        applyProfile: async p => { snap.profile = p; }
      }
    })
  };
}

/** A completed session with `answers` answers. */
function play(d: Device, answers = 3, endReason: ActivitySession['end_reason'] = 'completed') {
  const s: ActivitySession = {
    id: uuid(), patient_id: PATIENT, activity_type: 'photo_recall', activity_version: 1, difficulty: 1, language: 'en',
    started_at: new Date(Date.now() - 600_000).toISOString(), ended_at: endReason ? new Date().toISOString() : null, end_reason: endReason
  };
  d.snap.log.sessions.push(s);
  for (let i = 0; i < answers; i++) {
    d.snap.log.attempts.push({
      id: uuid(), session_id: s.id, patient_id: PATIENT, item_index: i, attempt_no: 1, content_id: 'f1', difficulty: 1, outcome: 'correct',
      response_ms: 2500, hints_used: 0, input_mode: 'tap', asr_confidence: null, responded_at: new Date(Date.now() - 500_000 + i * 1000).toISOString()
    } as ActivityAttempt);
  }
  return s;
}
const note = (over: Partial<CaregiverObservation> = {}): CaregiverObservation => ({
  observation_id: `obs-${++n}`, patient_id: PATIENT, caregiver_id: 'cg-01', category: 'routine', note: 'Synthetic: slept late', timestamp: 'today',
  observed_at: new Date().toISOString(), effect: 1, ...over
});
const memory = (over: Partial<MemoryRecord> = {}): MemoryRecord => ({
  id: `mem-${++n}`, patient_id: PATIENT, type: 'place', title: 'Tea garden', description: 'Evening walks', tags: [], language: 'en', media_id: null,
  person_name: null, relationship: null, event_date: null, source: 'caregiver', confirmation_state: 'caregiver_confirmed', excluded: false,
  exclusion_reason: null, review_due: null, created_by: 'cg', created_at: '2026-10-01T00:00:00.000Z', updated_at: '2026-10-01T00:00:00.000Z',
  state_changed_by: null, state_changed_at: null, version: 1, deleted_at: null, ...over
});

beforeEach(() => { server = new MemoryStore(); network = 'up'; dropPushAnswers = 0; serverClockOffsetMs = 0; skew = null; });
afterEach(async () => { for (const db of devices) await db.delete(); devices = []; });

describe('sync: offline first', () => {
  it('offline start: nothing is sent; everything is saved and waiting', async () => {
    const d = device();
    play(d, 3);
    d.snap.observations.push(note());
    const status = await syncOnce(d.deps(false), d.snap);
    expect(status).toMatchObject({ state: 'offline', waiting: 5, saved: 5, synced: 0 });
    expect(server.patients.size).toBe(0);
  });

  it('a session completed offline uploads when the connection returns; the patient is registered automatically', async () => {
    const d = device();
    play(d, 3);
    d.snap.observations.push(note());
    d.snap.memories.push(memory(), memory({ media_id: 'photo-1' }));
    const status = await syncOnce(d.deps(true), d.snap);
    expect(status).toMatchObject({ state: 'synced', waiting: 0, synced: 6, notUploaded: { photoMemories: 1, notesWithoutTime: 0 } });
    expect(server.patients.get(PATIENT)!.profile.familyMembers[0].photoUrl).toBe(''); // the photo stays on the device
    expect(server.sessions.size).toBe(1);
    expect(server.attempts.size).toBe(3);
    const [obs] = [...server.observations.values()];
    expect(obs).toMatchObject({ category: 'routine_change', severity: 1, source: 'typed', kind: 'original', author_id: 'carer-1' });
    expect(obs.id).toBe(cloudId('obs', d.snap.observations[0].observation_id));
    expect(server.memories.size).toBe(1);
  });

  it('after an app restart (fresh engine, same device storage), a resumed session closes once and nothing is sent twice', async () => {
    const d = device();
    const s = play(d, 2, null); // still open
    await syncOnce(d.deps(), d.snap);
    expect(server.sessions.get(s.id)!.end_reason).toBeNull();
    // restart: same storage, the session continues and is closed
    d.snap.log.attempts.push({ ...d.snap.log.attempts[0], id: uuid(), item_index: 2 });
    Object.assign(s, { ended_at: new Date().toISOString(), end_reason: 'completed' });
    const before = server.auditLog.length;
    const status = await syncOnce(d.deps(), d.snap);
    expect(status).toMatchObject({ state: 'synced', waiting: 0 });
    expect(server.sessions.get(s.id)!.end_reason).toBe('completed');
    expect(server.attempts.size).toBe(3);
    expect(server.auditLog.length).toBeGreaterThanOrEqual(before);
  });

  it('connection lost after the server saved a batch: the retry gets duplicates, never double records', async () => {
    const d = device();
    play(d, 3);
    dropPushAnswers = 1;
    const first = await syncOnce(d.deps(), d.snap);
    expect(first.state).toBe('offline');
    expect(first.waiting).toBe(4); // the device did not hear back, so it still counts them as waiting
    expect(server.attempts.size).toBe(3); // but the server has them
    const second = await syncOnce(d.deps(), d.snap);
    expect(second).toMatchObject({ state: 'synced', waiting: 0 });
    expect(server.sessions.size).toBe(1);
    expect(server.attempts.size).toBe(3);
  });

  it('runs one sync at a time', async () => {
    const d = device();
    play(d, 1);
    let runs = 0;
    const runner = createSyncRunner(async () => { runs++; return syncOnce(d.deps(), d.snap); });
    const [a, b] = await Promise.all([runner(), runner()]);
    expect(runs).toBe(1);
    expect(a).toBe(b);
  });

  it('a demo patient never uploads; signed out says so', async () => {
    const d = device();
    d.snap.profile = { ...d.snap.profile, isDemo: true };
    expect(await syncOnce(d.deps(), d.snap)).toMatchObject({ state: 'off', message: 'Demo patients stay on this device.' });
    const e = device();
    expect((await syncOnce(e.deps(true, null), e.snap)).state).toBe('not_signed_in');
    expect(server.patients.size).toBe(0);
  });

  it('old notes without a recorded time are not uploaded, and are counted', async () => {
    const d = device();
    d.snap.observations.push(note({ observed_at: undefined }));
    const status = await syncOnce(d.deps(), d.snap);
    expect(status.notUploaded.notesWithoutTime).toBe(1);
    expect(server.observations.size).toBe(0);
  });
});

describe('sync: conflicts and access', () => {
  it('a raw session that differs in the cloud is flagged, and the device copy is never overwritten', async () => {
    const d = device();
    const s = play(d, 0);
    await syncOnce(d.deps(), d.snap);
    const original = { ...s };
    s.difficulty = 3; // the device copy changed in a way the server never allows
    const status = await syncOnce(d.deps(), d.snap);
    expect(status.state).toBe('problem');
    expect(status.conflicts[0]).toMatchObject({ entity: 'activity_session', local_id: s.id });
    expect(d.snap.log.sessions[0].difficulty).toBe(3);
    expect(server.sessions.get(s.id)!.difficulty).toBe(original.difficulty);
  });

  it('memory edited on two devices: conflict, then the caregiver chooses', async () => {
    const a = device();
    const m = memory();
    a.snap.memories.push(m);
    await syncOnce(a.deps(), a.snap);
    const b = device();
    await syncOnce(b.deps(), b.snap); // device B downloads the memory
    expect(b.snap.memories).toHaveLength(1);
    // both edit
    b.snap.memories[0] = { ...b.snap.memories[0], title: 'Tea garden at dawn' };
    await syncOnce(b.deps(), b.snap);
    a.snap.memories[0] = { ...m, title: 'Tea garden in the rain' };
    const status = await syncOnce(a.deps(), a.snap);
    expect(status.conflicts.map(c => c.entity)).toContain('memory');
    await resolveMemoryConflict(a.deps() as SyncDeps & { api: NonNullable<SyncDeps['api']> }, a.snap, m.id, 'cloud');
    expect(a.snap.memories[0].title).toBe('Tea garden at dawn');
    expect((await syncOnce(a.deps(), a.snap)).conflicts).toEqual([]);
  });

  it('profile changed on two devices: conflict; "keep this device" overwrites the cloud', async () => {
    const a = device();
    await syncOnce(a.deps(), a.snap);
    const b = device();
    b.snap.profile = { ...b.snap.profile, hometown: 'Dibrugarh' };
    await syncOnce(b.deps(), b.snap); // registered already: B updates the cloud profile
    a.snap.profile = { ...a.snap.profile, hometown: 'Sivasagar' };
    const status = await syncOnce(a.deps(), a.snap);
    expect(status.conflicts[0]).toMatchObject({ entity: 'profile' });
    await resolveProfileConflict(a.deps() as SyncDeps & { api: NonNullable<SyncDeps['api']> }, a.snap, 'device');
    expect(server.patients.get(PATIENT)!.profile.hometown).toBe('Sivasagar');
    expect((await syncOnce(a.deps(), a.snap)).conflicts).toEqual([]);
  });

  it('cloud profile changes wait while a patient session is on screen', async () => {
    const a = device();
    await syncOnce(a.deps(), a.snap);
    const b = device();
    await syncOnce(b.deps(), b.snap);
    b.snap.profile = { ...b.snap.profile, honorific: 'Ma' };
    await syncOnce(b.deps(), b.snap);
    a.snap.patientSessionActive = true;
    await syncOnce(a.deps(), a.snap);
    expect(a.snap.profile.honorific).toBe('Aita');
    a.snap.patientSessionActive = false;
    await syncOnce(a.deps(), a.snap);
    expect(a.snap.profile.honorific).toBe('Ma');
    expect(a.snap.profile.familyMembers[0].photoMediaId).toBe('media-1'); // device photos kept
  });

  it('records from another device are downloaded and not sent back', async () => {
    const a = device();
    play(a, 2);
    a.snap.observations.push(note({ category: 'sleep' }));
    await syncOnce(a.deps(), a.snap);
    const b = device();
    const status = await syncOnce(b.deps(), b.snap);
    expect(b.snap.log.sessions).toHaveLength(1);
    expect(b.snap.log.attempts).toHaveLength(2);
    expect(b.snap.observations[0]).toMatchObject({ category: 'sleep', effect: 1 });
    expect(status).toMatchObject({ state: 'synced', waiting: 0 });
  });

  it('access removed: stops and keeps the device records', async () => {
    const d = device();
    play(d, 1);
    await syncOnce(d.deps(), d.snap);
    server.team.delete(`${PATIENT}:carer-1`);
    play(d, 1);
    const status = await syncOnce(d.deps(), d.snap);
    expect(status).toMatchObject({ state: 'problem', waiting: 2 });
    expect(status.message).toMatch(/no longer has access/);
    expect(d.snap.log.sessions).toHaveLength(2);
  });

  it('a patient id registered to another account is never overwritten', async () => {
    const { id: _id, timeZone: _tz, ...profile } = baseProfile();
    await server.createPatient(PATIENT, profile as never, 'someone-else');
    const d = device();
    play(d, 1);
    const status = await syncOnce(d.deps(), d.snap);
    expect(status.message).toMatch(/another cloud account/);
    expect(server.sessions.size).toBe(0);
  });

  it('warns when the device clock is far off', async () => {
    serverClockOffsetMs = -20 * 60_000; // the server is 20 minutes behind the device
    const d = device();
    const status = await syncOnce(d.deps(), d.snap);
    expect(status.clockSkewMinutes).toBe(20);
  });
});

describe('sync: conversation transcripts', () => {
  const turn = (text: string, speaker: 'sneha' | 'patient' = 'patient') => ({
    id: uuid(), patient_id: PATIENT, session_id: null, question_id: 'rule:family:f1:en', turn_no: n, speaker, text,
    source: speaker === 'patient' ? 'gemini' as const : 'app' as const, mood: speaker === 'patient' ? 'positive' as const : null, at: new Date().toISOString()
  });
  const withTurns = (d: Device) => { d.snap.turns = d.snap.turns ?? []; return d; };

  it('upload once, download on another device, never doubled', async () => {
    const a = withTurns(device());
    a.snap.turns!.push(turn('Tell me about Rina.', 'sneha'), turn('She makes pitha for Bihu.'));
    expect(await syncOnce(a.deps(), a.snap)).toMatchObject({ state: 'synced', waiting: 0 });
    expect(server.conversationTurns.size).toBe(2);
    expect(await syncOnce(a.deps(), a.snap)).toMatchObject({ waiting: 0 });
    expect(server.conversationTurns.size).toBe(2);

    const b = withTurns(device());
    const turns: unknown[] = [];
    const deps = b.deps();
    deps.sink.addTurns = async t => { turns.push(...t); b.snap.turns!.push(...t); };
    const status = await syncOnce(deps, b.snap);
    expect(turns).toHaveLength(2);
    expect(status.waiting).toBe(0);
  });

  it('wait (not fail) until the database update 0003 is applied, then upload', async () => {
    server.conversationTableMissing = true;
    const a = withTurns(device());
    play(a, 1);
    a.snap.turns!.push(turn('We drink tea together.'));
    const first = await syncOnce(a.deps(), a.snap);
    expect(first).toMatchObject({ waiting: 1, rejected: [] });
    expect(server.attempts.size).toBe(1); // everything else synced
    server.conversationTableMissing = false;
    expect(await syncOnce(a.deps(), a.snap)).toMatchObject({ state: 'synced', waiting: 0 });
    expect(server.conversationTurns.size).toBe(1);
  });
});
