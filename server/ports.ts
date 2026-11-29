import { z } from 'zod';
import { ActivityAttemptSchema, ActivitySessionSchema, CareRole, ConversationTurnSchema, MemorySchema, ObservationSchema, PatientProfileData } from '../src/shared/schemas.js';
import { ReportAggregate } from '../src/shared/report/types.js';
import { ModelClient } from '../src/shared/report/modelDraft.js';
import type { VoiceModel } from '../src/shared/voice/turn.js';

/** Boundaries the handlers depend on. Production: server/supabaseStore.ts. Tests: in-memory fakes. */

export type SessionRecord = z.infer<typeof ActivitySessionSchema>;
export type AttemptRecord = z.infer<typeof ActivityAttemptSchema>;
export type ObservationRecord = z.infer<typeof ObservationSchema>;
export type MemoryRecord = z.infer<typeof MemorySchema>;
export type ConversationTurnRecord = z.infer<typeof ConversationTurnSchema>;

/** Server-held fields: the author always comes from the verified token, never from the client. */
export type StoredObservation = ObservationRecord & { author_id: string; entered_at: string };
export type StoredMemory = MemoryRecord & { version: number; updated_at: string };

export interface PatientRow {
  id: string;
  profile: PatientProfileData;
  is_demo: boolean;
  time_zone: string;
  version: number;
  created_at: string;
  updated_at: string;
}

/** Stored rows carry the server's change sequence, used as the pull cursor. */
export type Stored<T> = T & { change_seq: number };

export interface AuthUser {
  id: string;
  email: string | null;
}

export interface AuthVerifier {
  /** Returns the user for a valid access token, or null. */
  verify(accessToken: string): Promise<AuthUser | null>;
}

export type UpdateResult =
  | { status: 'updated'; row: PatientRow }
  | { status: 'conflict'; row: PatientRow }
  | { status: 'missing' };

export interface AuditEntry {
  actor_id: string;
  patient_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  meta: Record<string, unknown>;
  /** Set by the store (database default now()); in-memory tests may set it. */
  at?: string;
}

export interface DataStore {
  getRole(patientId: string, userId: string): Promise<CareRole | null>;
  listPatients(userId: string): Promise<{ patient: PatientRow; role: CareRole }[]>;
  /** Creates the patient and makes `ownerId` its owner, atomically. Returns null if the id is taken. */
  createPatient(id: string, profile: PatientProfileData, ownerId: string, timeZone?: string): Promise<PatientRow | null>;
  getPatient(id: string): Promise<Stored<PatientRow> | null>;
  updatePatient(id: string, profile: PatientProfileData, baseVersion: number, timeZone?: string): Promise<UpdateResult>;

  getSessions(ids: string[]): Promise<Map<string, SessionRecord>>;
  getAttempts(ids: string[]): Promise<Map<string, AttemptRecord>>;
  insertSession(session: SessionRecord, recordedBy: string): Promise<void>;
  /** Closes an open session (sets ended_at/end_reason). */
  closeSession(session: SessionRecord): Promise<void>;
  insertAttempt(attempt: AttemptRecord, recordedBy: string): Promise<void>;

  getObservations(ids: string[]): Promise<Map<string, StoredObservation>>;
  insertObservation(observation: ObservationRecord, authorId: string): Promise<void>;
  getConversationTurns(ids: string[]): Promise<Map<string, ConversationTurnRecord>>;
  /** Returns false when the table is missing (migration 0003 not applied yet). */
  insertConversationTurn(turn: ConversationTurnRecord, recordedBy: string): Promise<boolean>;
  getMemories(ids: string[]): Promise<Map<string, StoredMemory>>;
  insertMemory(memory: MemoryRecord, createdBy: string): Promise<StoredMemory>;
  /** Conditional update: applies only if the stored version still equals `baseVersion`. */
  updateMemory(memory: MemoryRecord, baseVersion: number): Promise<{ status: 'updated'; row: StoredMemory } | { status: 'conflict' }>;
  /** patient_id of each existing media id. */
  getMediaPatients(ids: string[]): Promise<Map<string, string>>;

  /** Rows changed after `afterSeq`, in change order, at most `limit` per table. */
  changesSince(patientId: string, afterSeq: number, limit: number): Promise<{
    patient: Stored<PatientRow> | null;
    sessions: Stored<SessionRecord>[];
    attempts: Stored<AttemptRecord>[];
    observations: Stored<StoredObservation>[];
    memories: Stored<StoredMemory>[];
    conversationTurns: Stored<ConversationTurnRecord>[];
  }>;

  /** A patient's sessions, attempts and observations that started/were observed in [fromIso, toIso). */
  getPatientRecords(patientId: string, fromIso: string, toIso: string): Promise<{
    sessions: SessionRecord[]; attempts: AttemptRecord[]; observations: StoredObservation[];
  }>;
  getReport(id: string): Promise<ReportAggregate | null>;
  /**
   * Saves a report. New: only if the id is free ('exists' otherwise). Existing: only if its stored
   * updated_at still equals `baseUpdatedAt` ('conflict' otherwise). Versions and reviews are append-only.
   */
  saveReport(report: ReportAggregate, baseUpdatedAt: string | null): Promise<'saved' | 'exists' | 'conflict'>;

  /** How many audit entries this actor has for `action` since `sinceIso` (used for daily limits). */
  countAuditSince(actorId: string, action: string, sinceIso: string): Promise<number>;
  audit(entry: AuditEntry): Promise<void>;
}

export interface Deps {
  auth: AuthVerifier;
  store: DataStore;
  /** Language model for report drafts; null when not configured. */
  model?: ModelClient | null;
  /** Gemini listening and speaking for the patient conversation; null when not configured. */
  voice?: VoiceModel | null;
  now?: () => Date;
}
