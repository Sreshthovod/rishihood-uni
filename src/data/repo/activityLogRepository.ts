import { ActivityAttempt, ActivityLog, ActivitySession } from '../../domain/activityLog';
import { SnehaDB } from './db';

/** Storage boundary for raw activity records. UI code depends on this interface, not on Dexie. */
export interface ActivityLogRepository {
  load(): Promise<ActivityLog>;
  saveSession(session: ActivitySession): Promise<void>;
  saveAttempt(attempt: ActivityAttempt): Promise<void>;
  /** Idempotent bulk insert/update by id. */
  importLog(log: ActivityLog): Promise<void>;
  deletePatientData(patientId: string): Promise<void>;
}

export function createDexieActivityLogRepository(db: SnehaDB): ActivityLogRepository {
  return {
    async load() {
      const [sessions, attempts] = await Promise.all([db.sessions.toArray(), db.attempts.toArray()]);
      return { sessions, attempts };
    },
    async saveSession(session) {
      await db.sessions.put(session);
    },
    async saveAttempt(attempt) {
      await db.attempts.put(attempt);
    },
    async importLog(log) {
      await db.transaction('rw', db.sessions, db.attempts, async () => {
        await db.sessions.bulkPut(log.sessions);
        await db.attempts.bulkPut(log.attempts);
      });
    },
    async deletePatientData(patientId) {
      await db.transaction('rw', db.sessions, db.attempts, async () => {
        await db.sessions.where('patient_id').equals(patientId).delete();
        await db.attempts.where('patient_id').equals(patientId).delete();
      });
    }
  };
}
