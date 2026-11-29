import { ActivityAttempt, ActivitySession } from '../../domain/activityLog';
import { MemoryRecord } from '../../domain/memoryBank';
import { canonicalJson, sha256Hex, uuidFrom } from '../../shared/report/hash';
import type { PatientProfileData } from '../../shared/schemas';
import { PatientProfile } from '../../types/sneha';
import { CaregiverObservation } from '../../types/workflow';
import type { PullResponse, PushItem } from '../cloud/apiClient';
import { ConversationTurn } from '../voice/types';

/**
 * Device records ⇄ the server's strict sync schemas (src/shared/schemas.ts).
 * Cloud ids must be UUIDs: older device ids (e.g. "obs-1729…") get a stable UUID derived from them,
 * so every retry sends the same id and the server recognises duplicates.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (id: string) => UUID.test(id);
export const cloudId = (kind: string, localId: string) => (isUuid(localId) ? localId.toLowerCase() : uuidFrom(`${kind}:${localId}`));

/** Fingerprint of what was (or would be) sent; a record is "waiting" when this differs from the last accepted one. */
export const fingerprint = (value: unknown) => sha256Hex(canonicalJson(value));

/** Patients that never leave the device: demo and legacy sample patients, and ids the server cannot take. */
export function cannotSync(profile: PatientProfile): string | null {
  if (profile.isDemo || profile.id.startsWith('demo-') || profile.id === 'patient-001') return 'Demo patients stay on this device.';
  if (!profile.name.trim()) return 'Add the patient\'s name first.';
  if (!isUuid(profile.id)) return 'This patient was created by an older version and cannot be uploaded yet.';
  return null;
}

const noDataUrl = (url: string | undefined) => (url && url.startsWith('data:') ? '' : url ?? '');

/** The profile as the server stores it. Photos stay on the device (data: URLs are not uploaded). */
export function profileForCloud(p: PatientProfile): { profile: PatientProfileData; timeZone: string | undefined } {
  const { id: _id, isDemo: _demo, timeZone, ...rest } = p;
  const profile = {
    ...rest,
    voiceSpeed: Math.min(1.5, Math.max(0.5, rest.voiceSpeed || 1)),
    familyPhotoUrl: rest.familyPhotoUrl !== undefined ? noDataUrl(rest.familyPhotoUrl) : undefined,
    familyMembers: (rest.familyMembers ?? []).map(({ photoMediaId: _m, ...f }) => ({ ...f, photoUrl: noDataUrl(f.photoUrl) }))
  };
  if (profile.familyPhotoUrl === undefined) delete (profile as { familyPhotoUrl?: string }).familyPhotoUrl;
  return { profile: profile as PatientProfileData, timeZone };
}

export function sessionItem(s: ActivitySession): PushItem {
  return {
    entity: 'activity_session',
    data: {
      id: s.id, patient_id: s.patient_id, activity_type: s.activity_type, difficulty: s.difficulty, language: s.language,
      started_at: s.started_at, ended_at: s.ended_at, end_reason: s.end_reason,
      ...(s.activity_version !== undefined ? { activity_version: s.activity_version } : {}),
      ...(s.end_detail !== undefined ? { end_detail: s.end_detail } : {})
    }
  };
}

export function attemptItem(a: ActivityAttempt): PushItem {
  return {
    entity: 'activity_attempt',
    data: {
      id: a.id, session_id: a.session_id, patient_id: a.patient_id, item_index: a.item_index, attempt_no: a.attempt_no,
      content_id: a.content_id, difficulty: a.difficulty, outcome: a.outcome, response_ms: a.response_ms, hints_used: a.hints_used,
      input_mode: a.input_mode, asr_confidence: a.asr_confidence, responded_at: a.responded_at,
      ...(a.content_version !== undefined ? { content_version: a.content_version } : {}),
      ...(a.caregiver_assisted !== undefined ? { caregiver_assisted: a.caregiver_assisted } : {}),
      ...(a.was_offline !== undefined ? { was_offline: a.was_offline } : {})
    }
  };
}

const CATEGORY_TO_CLOUD: Record<string, string> = { routine: 'routine_change' };
const CATEGORY_FROM_CLOUD: Record<string, CaregiverObservation['category']> = { routine_change: 'routine' };

/** null when the note cannot be uploaded (older notes have no recorded time). */
export function observationItem(o: CaregiverObservation, patientId: string): PushItem | null {
  if (!o.observed_at) return null;
  return {
    entity: 'observation',
    data: {
      id: cloudId('obs', o.observation_id), patient_id: patientId, observed_at: o.observed_at,
      category: (CATEGORY_TO_CLOUD[o.category] ?? o.category) as never,
      severity: o.effect === undefined ? null : o.effect, note: o.note.slice(0, 4000),
      source: 'typed', kind: 'original', supersedes_id: null
    }
  };
}

/** null for memories with a photo: photos are not uploaded yet, and the server needs the photo first. */
export function memoryItem(m: MemoryRecord, baseVersion: number): PushItem | null {
  if (m.media_id) return null;
  return {
    entity: 'memory',
    base_version: baseVersion,
    data: {
      id: cloudId('mem', m.id), patient_id: m.patient_id, type: m.type, title: m.title, description: m.description, tags: m.tags,
      language: m.language, media_id: null, person_name: m.person_name, relationship: m.relationship, event_date: m.event_date,
      source: m.source, confirmation_state: m.confirmation_state, excluded: m.excluded, exclusion_reason: m.exclusion_reason,
      review_due: m.review_due, deleted_at: m.deleted_at
    } as never
  };
}

export function turnItem(t: ConversationTurn): PushItem {
  return {
    entity: 'conversation_turn',
    data: {
      id: t.id, patient_id: t.patient_id, session_id: t.session_id, question_id: t.question_id.slice(0, 200), turn_no: t.turn_no,
      speaker: t.speaker, text: t.text.slice(0, 2000), source: t.source, mood: t.mood, at: t.at
    }
  };
}

// ── From the server (records made on another device) ──

export function observationFromCloud(o: PullResponse['observations'][number]): CaregiverObservation | null {
  if (o.kind !== 'original') return null; // corrections are not made on this device yet
  return {
    observation_id: o.id, patient_id: o.patient_id, caregiver_id: o.author_id,
    category: CATEGORY_FROM_CLOUD[o.category] ?? (o.category as CaregiverObservation['category']), note: o.note,
    verified_by_caregiver: true, observed_at: o.observed_at, effect: o.severity === null ? null : (Math.min(o.severity, 2) as 0 | 1 | 2),
    timestamp: new Date(o.observed_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', month: 'short', day: 'numeric' })
  };
}

export function memoryFromCloud(m: PullResponse['memories'][number], local: MemoryRecord | undefined): MemoryRecord {
  const { version: _v, updated_at, ...fields } = m;
  return {
    ...(fields as unknown as Omit<MemoryRecord, 'created_by' | 'created_at' | 'updated_at' | 'state_changed_by' | 'state_changed_at' | 'version'>),
    id: local?.id ?? m.id,
    created_by: local?.created_by ?? 'another device',
    created_at: local?.created_at ?? updated_at,
    updated_at,
    state_changed_by: local?.state_changed_by ?? null,
    state_changed_at: local?.state_changed_at ?? null,
    version: (local?.version ?? 0) + 1
  } as MemoryRecord;
}
