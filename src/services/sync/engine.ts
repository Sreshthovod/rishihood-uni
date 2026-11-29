import { ActivityAttempt, ActivityLog, ActivitySession } from '../../domain/activityLog';
import { MemoryRecord } from '../../domain/memoryBank';
import { MAX_PUSH_BATCH } from '../../shared/schemas';
import type { PatientProfileData } from '../../shared/schemas';
import { PatientProfile } from '../../types/sneha';
import { CaregiverObservation } from '../../types/workflow';
import { ConversationTurn } from '../voice/types';
import { ApiClientError, PullResponse, PushItem, PushResult } from '../cloud/apiClient';
import {
  attemptItem, cannotSync, cloudId, fingerprint, memoryFromCloud, memoryItem, observationFromCloud, observationItem,
  profileForCloud, sessionItem, turnItem
} from './mappers';
import { emptyMeta, PatientSyncMeta, SyncEntity, SyncRow, SyncStatus } from './types';

/**
 * One sync pass for the patient on this device (docs/OFFLINE_SYNC.md):
 * register the patient → profile → upload what is waiting → download what other devices added.
 * - "Waiting" is derived: a record whose current fingerprint differs from the one the server accepted.
 * - The server answers duplicates for retries, so a pass interrupted at any point is safe to repeat.
 * - Raw session and answer records are never overwritten: a disagreement is flagged for the caregiver.
 * - Ordering on the server uses its change sequence; device clocks only date the records.
 */

export interface SyncApi {
  getPatient(id: string): Promise<{ patient: { id: string; profile: PatientProfileData; version: number; time_zone?: string } }>;
  createPatient(id: string, profile: PatientProfileData, timeZone?: string): Promise<{ patient: { version: number } }>;
  updatePatient(id: string, baseVersion: number, profile: PatientProfileData, timeZone?: string): Promise<{ patient: { version: number } }>;
  push(patientId: string, items: PushItem[]): Promise<{ results: PushResult[] }>;
  pull(patientId: string, since: string): Promise<PullResponse>;
}

export interface SyncSnapshot {
  profile: PatientProfile;
  log: ActivityLog;
  observations: CaregiverObservation[];
  memories: MemoryRecord[];
  /** Conversation transcripts (text only). */
  turns?: ConversationTurn[];
  /** A patient session is on screen: profile changes from the cloud wait until it ends. */
  patientSessionActive: boolean;
}

/** Where downloaded records go (the app's existing save functions). */
export interface SyncSink {
  addSessions(sessions: ActivitySession[]): Promise<void>;
  addAttempts(attempts: ActivityAttempt[]): Promise<void>;
  addObservations(observations: CaregiverObservation[]): Promise<void>;
  putMemories(memories: MemoryRecord[]): Promise<void>;
  applyProfile(profile: PatientProfile): Promise<void>;
  addTurns?(turns: ConversationTurn[]): Promise<void>;
}

export interface SyncStore {
  rows(patientId: string): Promise<SyncRow[]>;
  putRows(rows: SyncRow[]): Promise<void>;
  meta(patientId: string): Promise<PatientSyncMeta | null>;
  setMeta(meta: PatientSyncMeta): Promise<void>;
}

export interface SyncDeps {
  api: SyncApi | null; // null: not signed in
  store: SyncStore;
  sink: SyncSink;
  online: boolean;
  now: () => string;
  /** Device clock minus server clock from the latest response, if known. */
  clockSkewMs?: () => number | null;
}

const key = (entity: SyncEntity, localId: string) => `${entity}:${localId}`;
const MAX_PULL_PAGES = 50;
const CLOCK_WARNING_MS = 5 * 60_000;

interface Candidate {
  entity: SyncEntity;
  localId: string;
  item: PushItem;
  fp: string;
}

/** Everything that could be uploaded for this patient, in upload order (sessions before their answers). */
function candidates(snap: SyncSnapshot, rows: Map<string, SyncRow>): { list: Candidate[]; photoMemories: number; notesWithoutTime: number } {
  const pid = snap.profile.id;
  const list: Candidate[] = [];
  const add = (entity: SyncEntity, localId: string, item: PushItem | null) => {
    if (item) list.push({ entity, localId, item, fp: fingerprint(item.data) });
  };
  [...snap.log.sessions].filter(s => s.patient_id === pid).sort((a, b) => a.started_at.localeCompare(b.started_at))
    .forEach(s => add('activity_session', s.id, sessionItem(s)));
  [...snap.log.attempts].filter(a => a.patient_id === pid).sort((a, b) => a.responded_at.localeCompare(b.responded_at))
    .forEach(a => add('activity_attempt', a.id, attemptItem(a)));
  let notesWithoutTime = 0;
  for (const o of snap.observations.filter(x => x.patient_id === pid)) {
    const item = observationItem(o, pid);
    if (!item) notesWithoutTime++;
    add('observation', o.observation_id, item);
  }
  let photoMemories = 0;
  for (const m of snap.memories.filter(x => x.patient_id === pid)) {
    const item = memoryItem(m, rows.get(key('memory', m.id))?.server_version ?? 0);
    if (!item) photoMemories++;
    add('memory', m.id, item);
  }
  for (const t of (snap.turns ?? []).filter(x => x.patient_id === pid).sort((a, b) => a.at.localeCompare(b.at))) {
    add('conversation_turn', t.id, turnItem(t));
  }
  return { list, photoMemories, notesWithoutTime };
}

const isWaiting = (c: Candidate, row: SyncRow | undefined) =>
  !row || (row.status === 'synced' && row.fingerprint !== c.fp) || (row.status === 'rejected' && row.fingerprint !== c.fp);

export function computeStatus(snap: SyncSnapshot, rowList: SyncRow[], meta: PatientSyncMeta, extra: Partial<SyncStatus> = {}): SyncStatus {
  const rows = new Map(rowList.map(r => [r.key, r]));
  const { list, photoMemories, notesWithoutTime } = candidates(snap, rows);
  const waiting = list.filter(c => isWaiting(c, rows.get(key(c.entity, c.localId)))).length;
  const conflicts: SyncStatus['conflicts'] = rowList.filter(r => r.status === 'conflict').map(r => ({ entity: r.entity, local_id: r.local_id, detail: r.detail ?? '' }));
  if (meta.profile_conflict) conflicts.unshift({ entity: 'profile', local_id: snap.profile.id, detail: 'The profile was changed on another device too.' });
  const skew = extra.clockSkewMinutes ?? (meta.clock_skew_ms !== null && Math.abs(meta.clock_skew_ms) > CLOCK_WARNING_MS ? Math.round(meta.clock_skew_ms / 60_000) : null);
  const base: SyncStatus = {
    state: waiting > 0 ? 'waiting' : 'synced',
    message: null,
    saved: list.length + photoMemories + notesWithoutTime,
    waiting,
    synced: rowList.filter(r => r.status === 'synced').length,
    conflicts,
    rejected: rowList.filter(r => r.status === 'rejected').map(r => ({ entity: r.entity, local_id: r.local_id, detail: r.detail ?? r.code ?? '' })),
    notUploaded: { photoMemories, notesWithoutTime },
    lastSyncAt: meta.last_sync_at,
    clockSkewMinutes: skew
  };
  if (meta.access === 'removed') return { ...base, ...extra, state: 'problem', message: 'This account no longer has access to this patient in the cloud. Records stay on this device.' };
  if (meta.access === 'other_account') return { ...base, ...extra, state: 'problem', message: 'This patient is registered to another cloud account. Records stay on this device.' };
  if (conflicts.length || base.rejected.length) return { ...base, ...extra, state: extra.state ?? 'problem', message: extra.message ?? null };
  return { ...base, ...extra };
}

class StopSync extends Error {
  constructor(public readonly status: Partial<SyncStatus>) { super('stop'); }
}

function handleApiError(e: unknown, meta: PatientSyncMeta): never {
  if (e instanceof ApiClientError) {
    if (e.status === 0) throw new StopSync({ state: 'offline', message: 'No connection to the SNEHA server; records are saved on this device and will upload later.' });
    if (e.status === 401) throw new StopSync({ state: 'not_signed_in', message: 'Sign in again to keep uploading.' });
    if (e.status === 403) throw new StopSync({ state: 'problem', message: 'This account can view this patient but not add records.' });
    if (e.status === 422 && e.code === 'demo_patient') throw new StopSync({ state: 'off', message: 'Demo patients stay on this device.' });
    meta.last_error = e.message;
    throw new StopSync({ state: 'problem', message: e.message });
  }
  throw e;
}

/** Merges the cloud profile into the device's, keeping what the cloud does not hold (photos on this device). */
function profileFromCloud(local: PatientProfile, cloud: PatientProfileData, timeZone: string | undefined): PatientProfile {
  const photos = new Map((local.familyMembers ?? []).map(f => [f.id, f]));
  return {
    ...local,
    ...(cloud as unknown as Partial<PatientProfile>),
    id: local.id,
    isDemo: false,
    timeZone: timeZone ?? local.timeZone,
    familyMembers: cloud.familyMembers.map(f => {
      const mine = photos.get(f.id);
      return { ...f, photoUrl: f.photoUrl || mine?.photoUrl || '', ...(mine?.photoMediaId ? { photoMediaId: mine.photoMediaId } : {}) };
    })
  };
}

export async function syncOnce(deps: SyncDeps, snap: SyncSnapshot): Promise<SyncStatus> {
  const pid = snap.profile.id;
  const meta = (await deps.store.meta(pid)) ?? emptyMeta(pid);
  const rowList = await deps.store.rows(pid);
  const status = (extra: Partial<SyncStatus> = {}) => computeStatus(snap, rowList, meta, extra);

  const off = cannotSync(snap.profile);
  if (off) return status({ state: 'off', message: off });
  if (!deps.api) return status({ state: 'not_signed_in', message: 'Sign in to the SNEHA cloud account to upload records.' });
  if (!deps.online) return status({ state: 'offline', message: 'Offline: records are saved on this device and will upload when the connection returns.' });
  const api = deps.api;
  const now = deps.now();
  const rows = new Map(rowList.map(r => [r.key, r]));
  const save = async (changed: SyncRow[]) => {
    for (const r of changed) rows.set(r.key, r);
    await deps.store.putRows(changed);
  };
  const row = (c: { entity: SyncEntity; localId: string; fp: string; item: PushItem }, patch: Partial<SyncRow>): SyncRow => ({
    key: key(c.entity, c.localId), patient_id: pid, entity: c.entity, local_id: c.localId, cloud_id: (c.item.data as { id: string }).id,
    fingerprint: c.fp, status: 'synced', server_version: rows.get(key(c.entity, c.localId))?.server_version ?? null,
    code: null, detail: null, server_data: null, at: now, ...patch
  });

  try {
    // 1. Register the patient (or find it registered).
    let server: Awaited<ReturnType<SyncApi['getPatient']>>['patient'] | null = null;
    try {
      server = (await api.getPatient(pid)).patient;
      meta.registered = true;
      meta.access = 'ok';
    } catch (e) {
      if (!(e instanceof ApiClientError) || e.status !== 404) handleApiError(e, meta);
      if (meta.registered) {
        meta.access = 'removed';
        throw new StopSync({});
      }
      const { profile, timeZone } = profileForCloud(snap.profile);
      try {
        const created = await api.createPatient(pid, profile, timeZone);
        meta.registered = true;
        meta.access = 'ok';
        meta.profile_version = created.patient.version;
        meta.profile_fingerprint = fingerprint({ profile, timeZone });
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 409) {
          meta.access = 'other_account';
          throw new StopSync({});
        }
        handleApiError(err, meta);
      }
    }

    // 2. Profile: upload this device's changes; take the cloud's when only the cloud changed.
    if (server && !meta.profile_conflict) {
      const mine = profileForCloud(snap.profile);
      const mineFp = fingerprint(mine);
      const changedHere = mineFp !== meta.profile_fingerprint;
      const changedThere = meta.profile_version !== null && server.version !== meta.profile_version;
      if (changedHere && !changedThere) {
        try {
          const updated = await api.updatePatient(pid, meta.profile_version ?? server.version, mine.profile, mine.timeZone);
          meta.profile_version = updated.patient.version;
          meta.profile_fingerprint = mineFp;
        } catch (e) {
          if (!(e instanceof ApiClientError && e.status === 409)) handleApiError(e, meta);
          const current = (e.details as { current?: typeof server } | undefined)?.current ?? server;
          meta.profile_conflict = { server_profile: current.profile, server_version: current.version, server_time_zone: current.time_zone ?? 'Asia/Kolkata' };
        }
      } else if (changedThere && changedHere && meta.profile_fingerprint !== null) {
        meta.profile_conflict = { server_profile: server.profile, server_version: server.version, server_time_zone: server.time_zone ?? 'Asia/Kolkata' };
      } else if (changedThere || meta.profile_version === null) {
        if (!snap.patientSessionActive) {
          const merged = profileFromCloud(snap.profile, server.profile, server.time_zone);
          await deps.sink.applyProfile(merged);
          meta.profile_version = server.version;
          meta.profile_fingerprint = fingerprint(profileForCloud(merged));
        }
      }
    }

    // 3. Upload what is waiting, in batches.
    const { list } = candidates(snap, rows);
    const waiting = list.filter(c => isWaiting(c, rows.get(key(c.entity, c.localId))));
    for (let i = 0; i < waiting.length; i += MAX_PUSH_BATCH) {
      const batch = waiting.slice(i, i + MAX_PUSH_BATCH);
      let res: { results: PushResult[] };
      try {
        res = await api.push(pid, batch.map(c => c.item));
      } catch (e) {
        handleApiError(e, meta);
      }
      const changed: SyncRow[] = [];
      for (const r of res.results) {
        const c = batch[r.index];
        if (!c) continue;
        if (r.status === 'applied' || r.status === 'duplicate') {
          changed.push(row(c, { server_version: r.version ?? rows.get(key(c.entity, c.localId))?.server_version ?? null }));
        } else if (r.status === 'conflict') {
          changed.push(row(c, {
            status: 'conflict', server_data: r.server, code: 'conflict',
            detail: c.entity === 'memory' ? 'Changed on another device too.' : 'The cloud copy of this record differs; this device\'s copy is kept unchanged.'
          }));
        } else if (r.status === 'rejected' && r.code !== 'session_missing' && r.code !== 'not_available') {
          // (session_missing / not_available stay waiting and are retried on the next pass)
          changed.push(row(c, { status: 'rejected', code: r.code, detail: r.message }));
        }
      }
      await save(changed);
    }

    // 4. Download records added on other devices.
    const localSessions = new Set(snap.log.sessions.map(s => s.id));
    const localAttempts = new Set(snap.log.attempts.map(a => a.id));
    const localNotes = new Set(snap.observations.map(o => cloudId('obs', o.observation_id)));
    const localMemories = new Map(snap.memories.map(m => [cloudId('mem', m.id), m]));
    for (let page = 0; page < MAX_PULL_PAGES; page++) {
      let res: PullResponse;
      try {
        res = await api.pull(pid, meta.cursor);
      } catch (e) {
        handleApiError(e, meta);
      }
      const sessions = res.sessions.filter(s => !localSessions.has(s.id)) as ActivitySession[];
      const attempts = res.attempts.filter(a => !localAttempts.has(a.id)) as ActivityAttempt[];
      const notes = res.observations.filter(o => !localNotes.has(o.id)).map(observationFromCloud).filter((o): o is CaregiverObservation => Boolean(o));
      const localTurns = new Set((snap.turns ?? []).map(t => t.id));
      const turns = (res.conversation_turns ?? []).filter(t => !localTurns.has(t.id)) as ConversationTurn[];
      if (turns.length && deps.sink.addTurns) await deps.sink.addTurns(turns);
      if (sessions.length) await deps.sink.addSessions(sessions);
      if (attempts.length) await deps.sink.addAttempts(attempts);
      if (notes.length) await deps.sink.addObservations(notes);
      const pulledRows: SyncRow[] = [
        ...sessions.map(s => { const it = sessionItem(s); return row({ entity: 'activity_session', localId: s.id, item: it, fp: fingerprint(it.data) }, {}); }),
        ...attempts.map(a => { const it = attemptItem(a); return row({ entity: 'activity_attempt', localId: a.id, item: it, fp: fingerprint(it.data) }, {}); }),
        ...notes.map(o => { const it = observationItem(o, pid)!; return row({ entity: 'observation', localId: o.observation_id, item: it, fp: fingerprint(it.data) }, {}); }),
        ...(deps.sink.addTurns ? turns : []).map(t => { const it = turnItem(t); return row({ entity: 'conversation_turn', localId: t.id, item: it, fp: fingerprint(it.data) }, {}); })
      ];
      sessions.forEach(s => localSessions.add(s.id));
      attempts.forEach(a => localAttempts.add(a.id));
      notes.forEach(o => localNotes.add(o.observation_id));

      // Memories: take the cloud copy unless this device changed it too.
      const memoryUpdates: MemoryRecord[] = [];
      for (const m of res.memories) {
        const local = localMemories.get(m.id);
        const localRow = local ? rows.get(key('memory', local.id)) : undefined;
        const localItem = local ? memoryItem(local, localRow?.server_version ?? 0) : null;
        const unchangedHere = !local || (localRow?.status === 'synced' && localItem !== null && fingerprint(localItem.data) === localRow.fingerprint);
        if (localRow?.server_version === m.version) continue; // already have this version
        if (unchangedHere) {
          const merged = memoryFromCloud(m, local);
          memoryUpdates.push(merged);
          localMemories.set(m.id, merged);
          const it = memoryItem(merged, m.version)!;
          pulledRows.push(row({ entity: 'memory', localId: merged.id, item: it, fp: fingerprint(it.data) }, { server_version: m.version }));
        } else {
          pulledRows.push(row({ entity: 'memory', localId: local!.id, item: localItem ?? memoryItem({ ...local!, media_id: null }, 0)!, fp: localItem ? fingerprint(localItem.data) : '' }, {
            status: 'conflict', code: 'conflict', detail: 'Changed on another device too.', server_data: m, server_version: localRow?.server_version ?? null
          }));
        }
      }
      if (memoryUpdates.length) await deps.sink.putMemories(memoryUpdates);
      await save(pulledRows);
      meta.cursor = res.cursor;
      if (!res.has_more) break;
    }

    meta.last_sync_at = now;
    meta.last_error = null;
  } catch (e) {
    if (!(e instanceof StopSync)) {
      meta.last_error = e instanceof Error ? e.message : 'Sync failed';
      await persistMeta(deps, meta);
      return computeStatus(snap, [...rows.values()], meta, { state: 'problem', message: meta.last_error });
    }
    await persistMeta(deps, meta);
    return computeStatus(snap, [...rows.values()], meta, e.status);
  }
  await persistMeta(deps, meta);
  return computeStatus(snap, [...rows.values()], meta);
}

async function persistMeta(deps: SyncDeps, meta: PatientSyncMeta) {
  const skew = deps.clockSkewMs?.() ?? null;
  if (skew !== null) meta.clock_skew_ms = skew;
  await deps.store.setMeta(meta);
}

/** Runs at most one sync at a time; a call during a run waits for that run instead of starting another. */
export function createSyncRunner<T>(run: () => Promise<T>) {
  let current: Promise<T> | null = null;
  return () => {
    if (!current) current = run().finally(() => { current = null; });
    return current;
  };
}

// ── Caregiver choices for conflicts ──

export async function resolveProfileConflict(deps: SyncDeps & { api: SyncApi }, snap: SyncSnapshot, choice: 'cloud' | 'device') {
  const pid = snap.profile.id;
  const meta = (await deps.store.meta(pid)) ?? emptyMeta(pid);
  const c = meta.profile_conflict;
  if (!c) return;
  if (choice === 'cloud') {
    const merged = profileFromCloud(snap.profile, c.server_profile as PatientProfileData, c.server_time_zone);
    await deps.sink.applyProfile(merged);
    meta.profile_version = c.server_version;
    meta.profile_fingerprint = fingerprint(profileForCloud(merged));
  } else {
    const mine = profileForCloud(snap.profile);
    const updated = await deps.api.updatePatient(pid, c.server_version, mine.profile, mine.timeZone);
    meta.profile_version = updated.patient.version;
    meta.profile_fingerprint = fingerprint(mine);
  }
  meta.profile_conflict = null;
  await deps.store.setMeta(meta);
}

export async function resolveMemoryConflict(deps: SyncDeps & { api: SyncApi }, snap: SyncSnapshot, localId: string, choice: 'cloud' | 'device') {
  const pid = snap.profile.id;
  const rows = await deps.store.rows(pid);
  const r = rows.find(x => x.key === key('memory', localId));
  const local = snap.memories.find(m => m.id === localId);
  const server = r?.server_data as PullResponse['memories'][number] | undefined;
  if (!r || r.status !== 'conflict' || !server) return;
  if (choice === 'cloud') {
    const merged = memoryFromCloud(server, local);
    await deps.sink.putMemories([merged]);
    const it = memoryItem(merged, server.version)!;
    await deps.store.putRows([{ ...r, status: 'synced', fingerprint: fingerprint(it.data), server_version: server.version, server_data: null, code: null, detail: null, at: deps.now() }]);
  } else if (local) {
    const it = memoryItem(local, server.version);
    if (!it) return;
    const res = await deps.api.push(pid, [it]);
    const out = res.results[0];
    if (out?.status === 'applied' || out?.status === 'duplicate') {
      await deps.store.putRows([{ ...r, status: 'synced', fingerprint: fingerprint(it.data), server_version: out.version ?? server.version + 1, server_data: null, code: null, detail: null, at: deps.now() }]);
    }
  }
}
