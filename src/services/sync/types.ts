/** Sync bookkeeping kept on the device (docs/OFFLINE_SYNC.md). */

export type SyncEntity = 'activity_session' | 'activity_attempt' | 'observation' | 'memory' | 'conversation_turn';

/** What the server last accepted (or refused) for one device record. */
export interface SyncRow {
  key: string; // `${entity}:${localId}`
  patient_id: string;
  entity: SyncEntity;
  local_id: string;
  cloud_id: string;
  /** Fingerprint of the payload the server accepted; the record is waiting when its current fingerprint differs. */
  fingerprint: string;
  status: 'synced' | 'conflict' | 'rejected';
  /** Memories: the server version, needed for the next edit. */
  server_version: number | null;
  code: string | null;
  detail: string | null;
  /** For a memory conflict: the server's copy, so the caregiver can choose it. */
  server_data: unknown | null;
  at: string;
}

export interface PatientSyncMeta {
  patient_id: string;
  registered: boolean;
  access: 'ok' | 'removed' | 'other_account';
  profile_version: number | null;
  /** Fingerprint of the profile the server last accepted. */
  profile_fingerprint: string | null;
  profile_conflict: { server_profile: unknown; server_version: number; server_time_zone: string } | null;
  cursor: string;
  last_sync_at: string | null;
  last_error: string | null;
  /** Device clock minus server clock, in ms (from the last response). */
  clock_skew_ms: number | null;
}

export const emptyMeta = (patientId: string): PatientSyncMeta => ({
  patient_id: patientId, registered: false, access: 'ok', profile_version: null, profile_fingerprint: null, profile_conflict: null,
  cursor: '0', last_sync_at: null, last_error: null, clock_skew_ms: null
});

export type SyncState = 'off' | 'not_signed_in' | 'offline' | 'syncing' | 'synced' | 'waiting' | 'problem';

export interface SyncStatus {
  state: SyncState;
  /** Why syncing is off or what went wrong, in plain words. */
  message: string | null;
  saved: number;
  waiting: number;
  synced: number;
  conflicts: { entity: SyncEntity | 'profile'; local_id: string; detail: string }[];
  rejected: { entity: SyncEntity; local_id: string; detail: string }[];
  notUploaded: { photoMemories: number; notesWithoutTime: number };
  lastSyncAt: string | null;
  clockSkewMinutes: number | null;
}
