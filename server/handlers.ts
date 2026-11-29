import { z } from 'zod';
import {
  CareRole,
  CreatePatientSchema,
  PullQuerySchema,
  PushRequestSchema,
  UpdatePatientSchema
} from '../src/shared/schemas.js';
import { ApiError, ApiRequest, ApiResponse, ok, parse, requireMethod, withErrors } from './http.js';
import { AttemptRecord, AuthUser, Deps, MemoryRecord, ObservationRecord, PatientRow, SessionRecord, StoredMemory } from './ports.js';

export const WRITERS: CareRole[] = ['owner', 'caregiver'];
export const READERS: CareRole[] = ['owner', 'caregiver', 'clinician_viewer'];
export const PULL_PAGE_SIZE = 500;

export async function authenticate(req: ApiRequest, deps: Deps): Promise<AuthUser> {
  const header = req.headers['authorization'] ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) throw new ApiError(401, 'unauthenticated', 'Sign in required');
  const user = await deps.auth.verify(match[1]);
  if (!user) throw new ApiError(401, 'unauthenticated', 'Your session has expired; sign in again');
  return user;
}

/** 404 for non-members too, so the API does not reveal which patient ids exist. */
export async function authorize(deps: Deps, patientId: string, userId: string, allowed: CareRole[]): Promise<CareRole> {
  const role = await deps.store.getRole(patientId, userId);
  if (!role) throw new ApiError(404, 'not_found', 'Patient not found');
  if (!allowed.includes(role)) throw new ApiError(403, 'forbidden', 'Your role cannot make this change');
  return role;
}

const publicPatient = (p: PatientRow) => ({
  id: p.id,
  profile: p.profile,
  is_demo: p.is_demo,
  time_zone: p.time_zone,
  version: p.version,
  updated_at: p.updated_at
});

/** GET /api/me */
export const handleMe = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'GET');
  const user = await authenticate(req, deps);
  const patients = await deps.store.listPatients(user.id);
  return ok({
    user: { id: user.id, email: user.email },
    patients: patients.map(({ patient, role }) => ({ ...publicPatient(patient), role }))
  });
});

/** POST /api/patients */
export const handleCreatePatient = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'POST');
  const user = await authenticate(req, deps);
  const input = parse(CreatePatientSchema, req.body);
  const created = await deps.store.createPatient(input.id, input.profile, user.id, input.time_zone);
  if (!created) throw new ApiError(409, 'already_exists', 'A patient with this id already exists');
  await deps.store.audit({ actor_id: user.id, patient_id: created.id, action: 'create', entity: 'patient', entity_id: created.id, meta: {} });
  return ok({ patient: { ...publicPatient(created), role: 'owner' } }, 201);
});

/** GET or PATCH /api/patients/:id */
export const handlePatient = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'GET', 'PATCH');
  const user = await authenticate(req, deps);
  const id = parse(z.string().uuid(), req.query.id);

  if (req.method === 'GET') {
    const role = await authorize(deps, id, user.id, READERS);
    const patient = await deps.store.getPatient(id);
    if (!patient) throw new ApiError(404, 'not_found', 'Patient not found');
    return ok({ patient: { ...publicPatient(patient), role } });
  }

  await authorize(deps, id, user.id, WRITERS);
  const input = parse(UpdatePatientSchema, req.body);
  const result = await deps.store.updatePatient(id, input.profile, input.base_version, input.time_zone);
  if (result.status === 'missing') throw new ApiError(404, 'not_found', 'Patient not found');
  if (result.status === 'conflict') {
    throw new ApiError(409, 'version_conflict', 'This profile was changed elsewhere. Review the latest version.', { current: publicPatient(result.row) });
  }
  await deps.store.audit({ actor_id: user.id, patient_id: id, action: 'update', entity: 'patient', entity_id: id, meta: { version: result.row.version } });
  return ok({ patient: publicPatient(result.row) });
});

type ItemResult = { index: number; id: string } & (
  | { status: 'applied' | 'duplicate'; version?: number }
  | { status: 'conflict'; server: unknown }
  | { status: 'rejected'; code: string; message: string }
);

const sameTime = (a: string | null, b: string | null) => (a === null || b === null ? a === b : Date.parse(a) === Date.parse(b));
const TIME_FIELDS = new Set(['started_at', 'ended_at', 'responded_at', 'observed_at', 'deleted_at']);

/** Equality over the client-supplied fields of a record (timestamps compared as instants). */
function sameFields<T extends object>(stored: T, incoming: T): boolean {
  return (Object.keys(incoming) as (keyof T)[]).every(k => {
    const a = stored[k] as unknown;
    const b = incoming[k] as unknown;
    if (TIME_FIELDS.has(k as string)) return sameTime(a as string | null, b as string | null);
    return JSON.stringify(a) === JSON.stringify(b);
  });
}

const sameSessionStart = (a: SessionRecord, b: SessionRecord) =>
  a.activity_type === b.activity_type && a.difficulty === b.difficulty && a.language === b.language && sameTime(a.started_at, b.started_at);

const memoryFields = (m: StoredMemory): MemoryRecord => {
  const { version: _v, updated_at: _u, ...fields } = m;
  return fields;
};

/**
 * POST /api/sync/push — idempotent batch upload, applied in order.
 * Attempts and observations are append-only; a session may only change by being closed once;
 * memories are versioned. An id that already belongs to another patient is rejected without
 * revealing anything about that record.
 */
export const handlePush = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'POST');
  const user = await authenticate(req, deps);
  const input = parse(PushRequestSchema, req.body);
  const patientId = input.patient_id;
  await authorize(deps, patientId, user.id, WRITERS);
  const patient = await deps.store.getPatient(patientId);
  if (patient?.is_demo) throw new ApiError(422, 'demo_patient', 'Demo patient data is never uploaded');

  const idsOf = (entity: string) => input.items.filter(i => i.entity === entity).map(i => i.data.id);
  const attemptItems = input.items.flatMap(i => (i.entity === 'activity_attempt' ? [i.data] : []));
  const observationItems = input.items.flatMap(i => (i.entity === 'observation' ? [i.data] : []));
  const memoryItems = input.items.flatMap(i => (i.entity === 'memory' ? [i.data] : []));

  const [sessions, attempts, observations, memories, mediaPatients, turns] = await Promise.all([
    deps.store.getSessions([...new Set([...idsOf('activity_session'), ...attemptItems.map(a => a.session_id)])]),
    deps.store.getAttempts(idsOf('activity_attempt')),
    deps.store.getObservations([...new Set([...idsOf('observation'), ...observationItems.flatMap(o => (o.supersedes_id ? [o.supersedes_id] : []))])]),
    deps.store.getMemories(idsOf('memory')),
    deps.store.getMediaPatients([...new Set(memoryItems.flatMap(m => (m.media_id ? [m.media_id] : [])))]),
    deps.store.getConversationTurns(idsOf('conversation_turn'))
  ]);

  const results: ItemResult[] = [];
  const reject = (index: number, id: string, code: string, message: string) => results.push({ index, id, status: 'rejected', code, message });
  const ID_TAKEN = 'This id is already used by another record';

  for (const [index, item] of input.items.entries()) {
    const id = item.data.id;
    if (item.data.patient_id !== patientId) {
      reject(index, id, 'patient_mismatch', 'Record belongs to a different patient');
      continue;
    }

    switch (item.entity) {
      case 'activity_session': {
        const incoming = item.data;
        const existing = sessions.get(id);
        if (!existing) {
          await deps.store.insertSession(incoming, user.id);
          sessions.set(id, incoming);
          results.push({ index, id, status: 'applied' });
        } else if (existing.patient_id !== patientId) {
          reject(index, id, 'id_conflict', ID_TAKEN);
        } else if (!sameSessionStart(existing, incoming)) {
          results.push({ index, id, status: 'conflict', server: existing });
        } else if (existing.end_reason === incoming.end_reason && sameTime(existing.ended_at, incoming.ended_at)) {
          results.push({ index, id, status: 'duplicate' });
        } else if (existing.end_reason === null && incoming.end_reason !== null) {
          await deps.store.closeSession(incoming);
          sessions.set(id, incoming);
          results.push({ index, id, status: 'applied' });
        } else {
          results.push({ index, id, status: 'conflict', server: existing });
        }
        break;
      }

      case 'activity_attempt': {
        const incoming: AttemptRecord = item.data;
        const existing = attempts.get(id);
        const session = sessions.get(incoming.session_id);
        if (existing) {
          if (existing.patient_id !== patientId) reject(index, id, 'id_conflict', ID_TAKEN);
          else results.push(sameFields(existing, incoming) ? { index, id, status: 'duplicate' } : { index, id, status: 'conflict', server: existing });
        } else if (!session || session.patient_id !== patientId) {
          reject(index, id, 'session_missing', 'Upload the session before its attempts');
        } else {
          await deps.store.insertAttempt(incoming, user.id);
          attempts.set(id, incoming);
          results.push({ index, id, status: 'applied' });
        }
        break;
      }

      case 'observation': {
        const incoming: ObservationRecord = item.data;
        const existing = observations.get(id);
        const superseded = incoming.supersedes_id ? observations.get(incoming.supersedes_id) : null;
        if (existing) {
          if (existing.patient_id !== patientId) reject(index, id, 'id_conflict', ID_TAKEN);
          else {
            const { author_id: _a, entered_at: _e, ...fields } = existing;
            results.push(sameFields(fields as ObservationRecord, incoming) ? { index, id, status: 'duplicate' } : { index, id, status: 'conflict', server: existing });
          }
        } else if (incoming.supersedes_id && (!superseded || superseded.patient_id !== patientId)) {
          reject(index, id, 'superseded_missing', 'The observation being corrected was not found for this patient');
        } else {
          await deps.store.insertObservation(incoming, user.id);
          observations.set(id, { ...incoming, author_id: user.id, entered_at: new Date().toISOString() });
          results.push({ index, id, status: 'applied' });
        }
        break;
      }

      case 'conversation_turn': {
        // Append-only, like observations
        const incoming = item.data;
        const existing = turns.get(id);
        if (existing) {
          if (existing.patient_id !== patientId) reject(index, id, 'id_conflict', ID_TAKEN);
          else results.push(sameFields(existing, incoming) ? { index, id, status: 'duplicate' } : { index, id, status: 'conflict', server: existing });
        } else if (await deps.store.insertConversationTurn(incoming, user.id)) {
          turns.set(id, incoming);
          results.push({ index, id, status: 'applied' });
        } else {
          reject(index, id, 'not_available', 'Conversation transcripts cannot be stored in the cloud yet (database update 0003 not applied)');
        }
        break;
      }

      case 'memory': {
        const incoming: MemoryRecord = item.data;
        const existing = memories.get(id);
        if (existing && existing.patient_id !== patientId) {
          reject(index, id, 'id_conflict', ID_TAKEN);
        } else if (incoming.media_id && mediaPatients.get(incoming.media_id) !== patientId) {
          reject(index, id, 'media_missing', 'The linked media was not found for this patient');
        } else if (!existing) {
          if (item.base_version !== 0) {
            reject(index, id, 'memory_missing', 'This memory does not exist on the server');
          } else {
            const row = await deps.store.insertMemory(incoming, user.id);
            memories.set(id, row);
            results.push({ index, id, status: 'applied', version: row.version });
          }
        } else if (existing.version === item.base_version) {
          const updated = await deps.store.updateMemory(incoming, item.base_version);
          if (updated.status === 'conflict') {
            results.push({ index, id, status: 'conflict', server: (await deps.store.getMemories([id])).get(id) ?? null });
          } else {
            memories.set(id, updated.row);
            results.push({ index, id, status: 'applied', version: updated.row.version });
          }
        } else if (existing.version === item.base_version + 1 && sameFields(memoryFields(existing), incoming)) {
          results.push({ index, id, status: 'duplicate', version: existing.version }); // retry of an edit that already applied
        } else {
          results.push({ index, id, status: 'conflict', server: existing });
        }
        break;
      }
    }
  }

  const applied = results.filter(r => r.status === 'applied').length;
  if (applied > 0) {
    await deps.store.audit({ actor_id: user.id, patient_id: patientId, action: 'sync_push', entity: 'records', entity_id: null, meta: { applied, received: input.items.length } });
  }
  return ok({ results });
});

/**
 * GET /api/sync/pull?patient_id=…&since=<cursor> — rows changed after the cursor.
 * The cursor is the server change sequence; pages never skip rows.
 */
export const handlePull = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'GET');
  const user = await authenticate(req, deps);
  const q = parse(z.object({ patient_id: PullQuerySchema.shape.patient_id, since: z.string().regex(/^\d{1,18}$/).optional() }), req.query);
  await authorize(deps, q.patient_id, user.id, READERS);

  const after = q.since ? Number(q.since) : 0;
  const changes = await deps.store.changesSince(q.patient_id, after, PULL_PAGE_SIZE);
  const tables: { change_seq: number }[][] = [changes.sessions, changes.attempts, changes.observations, changes.memories, changes.conversationTurns];

  // If a table filled its page, later rows of other tables must wait for the next page.
  const lastSeq = (rows: { change_seq: number }[]) => rows[rows.length - 1]?.change_seq ?? after;
  const fullTables = tables.filter(rows => rows.length >= PULL_PAGE_SIZE);
  const hasMore = fullTables.length > 0;
  const cursor = hasMore
    ? Math.min(...fullTables.map(lastSeq))
    : Math.max(after, changes.patient?.change_seq ?? after, ...tables.map(lastSeq));
  const upTo = <T extends { change_seq: number }>(rows: T[]) =>
    rows.filter(r => r.change_seq <= cursor).map(({ change_seq: _seq, ...row }) => row);

  return ok({
    patient: changes.patient && changes.patient.change_seq <= cursor ? publicPatient(changes.patient) : null,
    sessions: upTo(changes.sessions),
    attempts: upTo(changes.attempts),
    observations: upTo(changes.observations),
    memories: upTo(changes.memories),
    conversation_turns: upTo(changes.conversationTurns),
    cursor: String(cursor),
    has_more: hasMore
  });
});

export type Handler = (req: ApiRequest, deps: Deps) => Promise<ApiResponse>;
