import { describe, it, expect, beforeEach } from 'vitest';
import { handleCreateReport, handleExportReport, handleGetReport, handleModelDraft, handleReportAction } from './reports.js';
import { createGeminiClient } from './llm/gemini.js';
import { ApiRequest } from './http.js';
import { fakeAuth, MemoryStore } from './testing/memoryStore.js';
import { Deps } from './ports.js';
import { ModelClient } from '../src/shared/report/modelDraft.js';
import { ReportAggregate } from '../src/shared/report/types.js';
import type { PatientProfileData } from '../src/shared/schemas.js';

const PATIENT = '11111111-1111-4111-8111-111111111111';
const OTHER_PATIENT = '44444444-4444-4444-8444-444444444444';
const REPORT = '55555555-5555-4555-8555-555555555555';
const uuidN = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const profile: PatientProfileData = {
  name: 'Test Patient', honorific: '', age: 70, gender: '', primaryLanguage: 'as', hometown: '', pastProfession: '',
  interests: [], favoriteMusic: [], favoriteFood: [], favoriteFestivals: [], nostalgicMemories: [],
  familyMembers: [], routine: [], fontSizePreference: 'large', highContrastMode: false, voiceSpeed: 0.95
};

let store: MemoryStore;
let deps: Deps;
let clock = 0;

const req = (user: string | null, over: Partial<ApiRequest> = {}): ApiRequest => ({
  method: 'GET', headers: user ? { authorization: `Bearer token-${user}` } : {}, query: {}, body: undefined, ...over
});

const createBody = (over: Record<string, unknown> = {}) => ({
  id: REPORT, patient_id: PATIENT, period: { from: '2026-10-10', to: '2026-10-16' },
  options: { include_observations: true, activity_types: [] }, use_model: false, ...over
});

const create = (user: string, over: Record<string, unknown> = {}) =>
  handleCreateReport(req(user, { method: 'POST', body: createBody(over) }), deps);

const act = (user: string, agg: ReportAggregate, body: Record<string, unknown>) =>
  handleReportAction(req(user, { method: 'POST', query: { id: agg.report.id }, body: { base_updated_at: agg.report.updated_at, ...body } }), deps);

const reportOf = (res: { body: unknown }) => (res.body as { report: ReportAggregate }).report;

beforeEach(async () => {
  clock = 0;
  store = new MemoryStore();
  deps = { auth: fakeAuth, store, now: () => new Date(Date.UTC(2026, 9, 17, 6, 0, ++clock)) };
  await store.createPatient(PATIENT, profile, 'owner-1');
  await store.createPatient(OTHER_PATIENT, profile, 'owner-2');
  store.addMember(PATIENT, 'carer-1', 'caregiver');
  store.addMember(PATIENT, 'doctor-1', 'clinician_viewer');
  // Synthetic records: three photo-recall sessions, five answers each
  for (let d = 0; d < 3; d++) {
    const sessionId = uuidN(100 + d);
    await store.insertSession({
      id: sessionId, patient_id: PATIENT, activity_type: 'photo_recall', activity_version: 1, difficulty: 1, language: 'as',
      started_at: `2026-10-1${1 + d}T04:00:00.000Z`, ended_at: `2026-10-1${1 + d}T04:05:00.000Z`, end_reason: 'completed'
    } as never);
    for (let i = 0; i < 5; i++) {
      await store.insertAttempt({
        id: uuidN(200 + d * 10 + i), session_id: sessionId, patient_id: PATIENT, item_index: i, attempt_no: 1, content_id: null, difficulty: 1,
        outcome: i < 4 ? 'correct' : 'incorrect', response_ms: 2500, hints_used: 0, input_mode: 'tap', asr_confidence: null,
        responded_at: `2026-10-1${1 + d}T04:01:00.000Z`
      } as never);
    }
  }
  await store.insertObservation({
    id: uuidN(300), patient_id: PATIENT, observed_at: '2026-10-12T02:00:00.000Z', category: 'sleep', severity: 1,
    note: 'Synthetic: restless night', source: 'typed', kind: 'original', supersedes_id: null
  }, 'carer-1');
});

describe('report API: access', () => {
  it('requires sign-in and hides other patients and their reports', async () => {
    expect((await handleCreateReport(req(null, { method: 'POST', body: createBody() }), deps)).status).toBe(401);
    expect((await create('stranger')).status).toBe(404);
    expect((await create('owner-2', { patient_id: OTHER_PATIENT })).status).toBe(201);
    // owner-2 can't read or export it through a patient they don't belong to, and vice versa
    expect((await handleGetReport(req('carer-1', { query: { id: REPORT } }), deps)).status).toBe(404);
    expect((await handleExportReport(req('carer-1', { query: { id: REPORT, version_id: uuidN(1) } }), deps)).status).toBe(404);
  });

  it('lets a clinician read and export but not review or approve', async () => {
    const agg = reportOf(await create('carer-1'));
    expect((await handleGetReport(req('doctor-1', { query: { id: REPORT } }), deps)).status).toBe(200);
    const claim = agg.versions[0].claims[0];
    expect((await act('doctor-1', agg, { action: 'review', claim_id: claim.id, verdict: 'accurate' })).status).toBe(403);
  });

  it('rejects a report id already used for another patient, without revealing it', async () => {
    await create('owner-2', { patient_id: OTHER_PATIENT });
    const res = await create('carer-1');
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).not.toContain(OTHER_PATIENT);
  });
});

describe('report API: workflow', () => {
  it('a duplicate request returns the stored report and drafts once', async () => {
    const first = await create('carer-1');
    const second = await create('carer-1');
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body).toMatchObject({ duplicate: true });
    expect(reportOf(second)).toEqual(reportOf(first));
    expect(store.auditLog.filter(a => a.entity === 'report' && a.action === 'create')).toHaveLength(1);
  });

  it('calculates facts from server records only, and runs review → revise → approve → export', async () => {
    let agg = reportOf(await create('carer-1'));
    expect(agg.snapshot.counts).toMatchObject({ sessions: 3, attempts: 15, observations: 1 });
    expect(agg.snapshot.facts.some(f => f.text.includes('12 of 15 scored answers'))).toBe(true);

    const [first, ...rest] = agg.versions[0].claims;
    let res = await act('carer-1', agg, { action: 'review', claim_id: first.id, verdict: 'incorrect', correction: 'There was a fourth session on paper' });
    expect(res.status).toBe(200);
    agg = reportOf(res);
    for (const c of rest) agg = reportOf(await act('carer-1', agg, { action: 'review', claim_id: c.id, verdict: 'accurate' }));
    expect(agg.report.status).toBe('revision_needed');
    expect(agg.reviews[0]).toMatchObject({ reviewer_id: 'carer-1', review_round: 1 });

    // Export before approval is refused
    expect((await handleExportReport(req('carer-1', { query: { id: REPORT, version_id: agg.versions[0].id } }), deps)).status).toBe(409);

    agg = reportOf(await act('carer-1', agg, { action: 'revise' }));
    const v2 = agg.versions[1];
    for (const c of v2.claims) {
      if (agg.reviews.some(r => r.claim_id === c.id) || c.origin === 'kept' && !c.disputed) continue;
      agg = reportOf(await act('carer-1', agg, { action: 'review', claim_id: c.id, verdict: 'accurate' }));
    }
    res = await act('carer-1', agg, { action: 'approve', version_id: v2.id });
    expect(res.status).toBe(200);
    agg = reportOf(res);
    expect(agg.versions[1].approval).toMatchObject({ by: 'carer-1' });

    const exported = await handleExportReport(req('doctor-1', { query: { id: REPORT, version_id: v2.id } }), deps);
    expect(exported.status).toBe(200);
    const doc = (exported.body as { document: { patient_label: string; disclaimer: string; version_no: number } }).document;
    expect(doc).toMatchObject({ patient_label: 'Test Patient', version_no: 2 });
    expect(JSON.stringify(doc)).not.toContain('"age"');
    // A stale request (base before approval) is refused and changes nothing
    const stale = await act('carer-1', { ...agg, report: { ...agg.report, updated_at: '2026-10-17T06:00:01.000Z' } }, { action: 'edit', claim_id: v2.claims[0].id, text: 'Changed' });
    expect(stale.status).toBe(409);
    expect((await store.getReport(REPORT))!.versions).toHaveLength(2);
  });

  it('an edit after approval supersedes the approved version', async () => {
    let agg = reportOf(await create('carer-1'));
    for (const c of agg.versions[0].claims) agg = reportOf(await act('carer-1', agg, { action: 'review', claim_id: c.id, verdict: 'accurate' }));
    agg = reportOf(await act('carer-1', agg, { action: 'approve', version_id: agg.versions[0].id }));
    const q = agg.versions[0].claims.find(c => c.kind === 'interpretation')!;
    agg = reportOf(await act('carer-1', agg, { action: 'edit', claim_id: q.id, text: 'Is a morning session better?' }));
    expect(agg.report.status).toBe('draft');
    const res = await handleExportReport(req('carer-1', { query: { id: REPORT, version_id: agg.versions[0].id } }), deps);
    expect(res).toMatchObject({ status: 409, body: { error: { code: 'superseded' } } });
  });

  it('a review that needs a correction is refused without one', async () => {
    const agg = reportOf(await create('carer-1'));
    const res = await act('carer-1', agg, { action: 'review', claim_id: agg.versions[0].claims[0].id, verdict: 'partly_accurate' });
    expect(res).toMatchObject({ status: 409, body: { error: { code: 'correction_required' } } });
  });
});

describe('report API: language model', () => {
  const model = (fn: ModelClient['generateJson']): ModelClient => ({ modelId: 'gemini-test', generateJson: fn });

  it('uses a valid model draft and never sends caregiver note text', async () => {
    let sent = '';
    deps.model = model(async ({ user }) => {
      sent = user;
      return { sections: [{ key: 'coverage', claims: [{ text: 'Sessions on 3 of 7 days.', kind: 'measured', fact_ids: ['F1'] }] }] };
    });
    const agg = reportOf(await create('carer-1', { use_model: true }));
    expect(agg.versions[0].drafter).toMatchObject({ kind: 'ai_model', model_id: 'gemini-test' });
    expect(sent).not.toContain('restless night');
    expect(sent).not.toContain('Test Patient');
    expect(sent).not.toContain(uuidN(100));
  });

  it('falls back to fixed rules on provider failure or hallucination, recording why', async () => {
    deps.model = model(async () => { throw new Error('model service answered HTTP 500'); });
    const failed = reportOf(await create('carer-1', { use_model: true }));
    expect(failed.report.status).toBe('draft');
    expect(failed.versions[0].drafter).toMatchObject({ kind: 'template', fallback_reason: expect.stringContaining('HTTP 500') });

    deps.model = model(async () => ({ sections: [{ key: 'coverage', claims: [{ text: 'Accuracy was 97%.', kind: 'calculated', fact_ids: ['F2'] }] }] }));
    const halluc = reportOf(await create('carer-1', { id: uuidN(901), use_model: true }));
    expect(halluc.versions[0].drafter.kind).toBe('template');
  });

  it('stateless draft endpoint: 503 without a model, members only, and validates its input', async () => {
    const body = { patient_id: PATIENT, period: { from: '2026-10-10', to: '2026-10-16' }, facts: [{ id: 'F1', kind: 'measured', topic: 'coverage', text: 'x' }] };
    expect((await handleModelDraft(req('carer-1', { method: 'POST', body }), deps)).status).toBe(503);
    deps.model = model(async () => ({ sections: [] }));
    expect((await handleModelDraft(req('stranger', { method: 'POST', body }), deps)).status).toBe(404);
    expect((await handleModelDraft(req('carer-1', { method: 'POST', body: { ...body, facts: [{ ...body.facts[0], note: 'free text' }] } }), deps)).status).toBe(400);
    expect((await handleModelDraft(req('carer-1', { method: 'POST', body }), deps)).status).toBe(200);
    deps.model = model(async () => { throw new Error('timeout'); });
    expect((await handleModelDraft(req('carer-1', { method: 'POST', body }), deps)).status).toBe(502);
  });
});

describe('Gemini client', () => {
  const ok = (text: string) => async () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });

  it('sends the key in a header (not the URL), asks for JSON, and parses the answer', async () => {
    let call: { url: string; headers: Record<string, string>; body: string } | null = null;
    const client = createGeminiClient({
      apiKey: 'secret-key', model: 'gemini-test',
      fetch: async (url, init) => { call = { url, headers: init.headers, body: init.body }; return ok('{"sections":[]}')(); }
    });
    expect(await client.generateJson({ system: 's', user: 'u', timeoutMs: 1000 })).toEqual({ sections: [] });
    expect(call!.url).toBe('https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent');
    expect(call!.url).not.toContain('secret-key');
    expect(call!.headers['x-goog-api-key']).toBe('secret-key');
    expect(JSON.parse(call!.body).generationConfig).toMatchObject({ temperature: 0, responseMimeType: 'application/json' });
  });

  it('turns HTTP errors, refusals, non-JSON and timeouts into errors', async () => {
    const make = (f: Parameters<typeof createGeminiClient>[0]['fetch']) => createGeminiClient({ apiKey: 'k', fetch: f, retryDelayMs: 1 });
    const call = (c: ModelClient, timeoutMs = 1000) => c.generateJson({ system: 's', user: 'u', timeoutMs });
    await expect(call(make(async () => ({ ok: false, status: 429, json: async () => ({}) })))).rejects.toThrow('HTTP 429');
    // a brief overload is retried once
    let calls = 0;
    const flaky = make(async () => (++calls === 1 ? { ok: false, status: 503, json: async () => ({}) } : ok('{"x":1}')()));
    expect(await call(flaky)).toEqual({ x: 1 });
    expect(calls).toBe(2);
    let notFound = 0;
    await expect(call(make(async () => { notFound++; return { ok: false, status: 404, json: async () => ({}) }; }))).rejects.toThrow('HTTP 404');
    expect(notFound).toBe(1); // other errors are not retried
    await expect(call(make(async () => ({ ok: true, status: 200, json: async () => ({ promptFeedback: { blockReason: 'SAFETY' } }) })))).rejects.toThrow('SAFETY');
    await expect(call(make(ok('not json')))).rejects.toThrow('not JSON');
    const hanging = make((_url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')))));
    await expect(call(hanging, 20)).rejects.toThrow('did not answer');
    // A request that ignores the abort signal still ends at the time limit
    const deaf = make(() => new Promise(() => undefined));
    const t0 = Date.now();
    await expect(call(deaf, 50)).rejects.toThrow('did not answer within');
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(() => createGeminiClient({ apiKey: 'k', model: '../evil' })).toThrow();
  });

  it('moves to another model when the main one stays busy (503/429), but not on other errors', async () => {
    const seen: string[] = [];
    const client = createGeminiClient({
      apiKey: 'k', model: 'main', fallbackModels: ['backup', 'lite'], retryDelayMs: 1,
      fetch: async url => { seen.push(url.split('/models/')[1]); return url.includes('/main:') ? { ok: false, status: 503, json: async () => ({}) } : ok('{"x":2}')(); }
    });
    expect(await client.generateJson({ system: 's', user: 'u', timeoutMs: 5000 })).toEqual({ x: 2 });
    expect(seen).toEqual(['main:generateContent', 'main:generateContent', 'backup:generateContent']);
    expect(client.modelId).toBe('main');

    const bad = createGeminiClient({
      apiKey: 'k', model: 'main', fallbackModels: ['backup'], retryDelayMs: 1,
      fetch: async () => ({ ok: false, status: 400, json: async () => ({}) })
    });
    await expect(bad.generateJson({ system: 's', user: 'u', timeoutMs: 5000 })).rejects.toThrow('HTTP 400');
    // all busy: the last error is reported
    const allBusy = createGeminiClient({ apiKey: 'k', model: 'main', fallbackModels: ['backup'], retryDelayMs: 1, fetch: async () => ({ ok: false, status: 503, json: async () => ({}) }) });
    await expect(allBusy.generateJson({ system: 's', user: 'u', timeoutMs: 5000 })).rejects.toThrow('HTTP 503');
  });
});
