import { ActivityLog } from '../../domain/activityLog';
import { newId } from '../../utils/id';
import { SnehaDB } from './db';

export type StorageLike = Pick<Storage, 'length' | 'key' | 'getItem'>;

const MIGRATION_KEY = 'migration.localStorage.v1';
const PHASE1_ACTIVITY_LOG_KEY = 'sneha_app_activity_log_v1';

/** All raw SNEHA values in localStorage (keys starting with "sneha"). */
export function snapshotLocalStorage(storage: StorageLike): Record<string, string> {
  const data: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && key.startsWith('sneha')) {
      const value = storage.getItem(key);
      if (value !== null) data[key] = value;
    }
  }
  return data;
}

export interface MigrationResult {
  ran: boolean;
  backupId: string | null;
  importedSessions: number;
  importedAttempts: number;
}

/**
 * One-time, idempotent move of the Phase 1 activity log from localStorage into IndexedDB.
 * Takes a full backup of every SNEHA localStorage key first. localStorage is left untouched.
 */
export async function migrateLocalStorage(db: SnehaDB, storage: StorageLike, now: () => Date = () => new Date()): Promise<MigrationResult> {
  if (await db.meta.get(MIGRATION_KEY)) {
    return { ran: false, backupId: null, importedSessions: 0, importedAttempts: 0 };
  }

  const snapshot = snapshotLocalStorage(storage);
  let legacy: ActivityLog = { sessions: [], attempts: [] };
  const raw = snapshot[PHASE1_ACTIVITY_LOG_KEY];
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<ActivityLog>;
      legacy = { sessions: parsed.sessions ?? [], attempts: parsed.attempts ?? [] };
    } catch {
      // Unreadable value: keep it in the backup, import nothing.
    }
  }

  // Phase 1 attempts had no per-item difficulty; use the session's level.
  const sessionDifficulty = new Map(legacy.sessions.map(s => [s.id, s.difficulty]));
  const attempts = legacy.attempts.map(a => ({ ...a, difficulty: a.difficulty ?? sessionDifficulty.get(a.session_id) ?? 1 }));

  const backupId = newId();
  // Re-checked inside the transaction so a concurrent second start-up does nothing.
  const ran = await db.transaction('rw', [db.backups, db.sessions, db.attempts, db.meta], async () => {
    if (await db.meta.get(MIGRATION_KEY)) return false;
    await db.backups.add({ id: backupId, created_at: now().toISOString(), reason: 'before-indexeddb-migration', data: snapshot });
    await db.sessions.bulkPut(legacy.sessions);
    await db.attempts.bulkPut(attempts);
    await db.meta.put({ key: MIGRATION_KEY, value: { at: now().toISOString(), backupId } });
    return true;
  });

  return ran
    ? { ran: true, backupId, importedSessions: legacy.sessions.length, importedAttempts: attempts.length }
    : { ran: false, backupId: null, importedSessions: 0, importedAttempts: 0 };
}

/** Everything SNEHA stores on this device, as one JSON-serialisable object for the caregiver to download. */
export async function exportLocalData(db: SnehaDB, storage: StorageLike, now: () => Date = () => new Date()) {
  const [sessions, attempts, backups] = await Promise.all([db.sessions.toArray(), db.attempts.toArray(), db.backups.toArray()]);
  return {
    format: 'sneha-local-backup',
    version: 1,
    exported_at: now().toISOString(),
    local_storage: snapshotLocalStorage(storage),
    indexeddb: { sessions, attempts },
    previous_backups: backups
  };
}
