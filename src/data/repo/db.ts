import Dexie, { Table } from 'dexie';
import { ActivityAttempt, ActivitySession } from '../../domain/activityLog';
import { MemoryRecord } from '../../domain/memoryBank';
import { StoredPlan } from '../../domain/difficultyState';
import { ReportAggregate } from '../../shared/report/types';
import { PersonalQuestion } from '../../shared/questions/types';
import { SyncRow } from '../../services/sync/types';
import { ConversationTurn, VoiceClip } from '../../services/voice/types';

export interface MetaRow {
  key: string;
  value: unknown;
}

/** Snapshot of raw localStorage values taken before a migration. */
export interface BackupRow {
  id: string;
  created_at: string;
  reason: string;
  data: Record<string, string>;
}

/**
 * Local IndexedDB store. Schema changes must add a new `version(n)`; never edit an existing one.
 * Becomes the offline cache once the Supabase backend and sync engine exist (Phases 3–4).
 */
/** A stored photo. Binary data stays on the device; records reference it by id. */
export interface MediaRow {
  id: string;
  patient_id: string;
  blob: Blob;
  mime_type: string;
  byte_size: number;
  /** null when the browser could not hash it (insecure context); computed again before upload. */
  sha256: string | null;
  created_at: string;
  /** null for photos migrated from older versions, where consent was not recorded. */
  consent: { statement: string; confirmed_by: string; confirmed_at: string } | null;
}

export class SnehaDB extends Dexie {
  sessions!: Table<ActivitySession, string>;
  attempts!: Table<ActivityAttempt, string>;
  meta!: Table<MetaRow, string>;
  backups!: Table<BackupRow, string>;
  memories!: Table<MemoryRecord, string>;
  media!: Table<MediaRow, string>;
  plans!: Table<StoredPlan, string>;
  /** One row per report: snapshot, versions and reviews together (id = report.id). */
  reports!: Table<ReportAggregate & { id: string; patient_id: string }, string>;
  /** Approved, suggested, rejected and retired AI questions (rule-based and built-in ones are not stored). */
  questions!: Table<PersonalQuestion, string>;
  /** What the server last accepted for each uploaded record (services/sync). */
  sync!: Table<SyncRow, string>;
  /** SNEHA's spoken audio (Gemini voice), so repeated phrases play instantly and offline. */
  voice_cache!: Table<VoiceClip, string>;
  /** What was said in patient conversations (text only; audio is never stored). */
  conversation_turns!: Table<ConversationTurn, string>;

  constructor(name = 'sneha') {
    super(name);
    this.version(1).stores({
      sessions: 'id, patient_id, started_at',
      attempts: 'id, session_id, patient_id',
      meta: 'key',
      backups: 'id, created_at'
    });
    this.version(2).stores({
      memories: 'id, patient_id',
      media: 'id, patient_id'
    });
    this.version(3).stores({
      plans: 'id, patient_id, date'
    });
    this.version(4).stores({
      reports: 'id, patient_id'
    });
    this.version(5).stores({
      questions: 'id, patient_id, status'
    });
    this.version(6).stores({
      sync: 'key, patient_id, status'
    });
    this.version(7).stores({
      voice_cache: 'key, last_used',
      conversation_turns: 'id, patient_id, session_id, at'
    });
  }
}
