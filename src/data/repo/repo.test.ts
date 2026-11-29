import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SnehaDB } from './db';
import { createDexieActivityLogRepository } from './activityLogRepository';
import { exportLocalData, migrateLocalStorage, StorageLike } from './localMigration';
import { ActivityAttempt, ActivitySession } from '../../domain/activityLog';

let db: SnehaDB;
let dbCount = 0;

beforeEach(() => {
  db = new SnehaDB(`test-${++dbCount}`);
});

afterEach(async () => {
  await db.delete();
});

const fakeStorage = (data: Record<string, string>): StorageLike => {
  const keys = Object.keys(data);
  return { length: keys.length, key: i => keys[i] ?? null, getItem: k => (k in data ? data[k] : null) };
};

const session = (id: string, patient = 'p1'): ActivitySession => ({
  id, patient_id: patient, activity_type: 'photo_recall', difficulty: 2, language: 'as',
  started_at: '2026-10-10T04:00:00.000Z', ended_at: null, end_reason: null
});

const attempt = (id: string, sessionId: string, patient = 'p1'): ActivityAttempt => ({
  id, session_id: sessionId, patient_id: patient, item_index: 0, attempt_no: 1, content_id: null, difficulty: 2,
  outcome: 'correct', response_ms: 1500, hints_used: 0, input_mode: 'tap', asr_confidence: null,
  responded_at: '2026-10-10T04:00:02.000Z'
});

describe('Dexie activity log repository', () => {
  it('persists sessions and attempts and updates a session in place', async () => {
    const repo = createDexieActivityLogRepository(db);
    await repo.saveSession(session('s1'));
    await repo.saveAttempt(attempt('a1', 's1'));
    await repo.saveSession({ ...session('s1'), end_reason: 'completed', ended_at: '2026-10-10T04:05:00.000Z' });

    const log = await repo.load();
    expect(log.sessions).toHaveLength(1);
    expect(log.sessions[0].end_reason).toBe('completed');
    expect(log.attempts).toHaveLength(1);
  });

  it('imports idempotently and deletes only one patient', async () => {
    const repo = createDexieActivityLogRepository(db);
    const log = { sessions: [session('s1'), session('s2', 'demo')], attempts: [attempt('a1', 's1'), attempt('a2', 's2', 'demo')] };
    await repo.importLog(log);
    await repo.importLog(log);
    expect((await repo.load()).sessions).toHaveLength(2);

    await repo.deletePatientData('demo');
    const after = await repo.load();
    expect(after.sessions.map(s => s.id)).toEqual(['s1']);
    expect(after.attempts.map(a => a.id)).toEqual(['a1']);
  });
});

describe('localStorage migration', () => {
  const legacyAttempt = { ...attempt('a1', 's1') } as Partial<ActivityAttempt>;
  delete legacyAttempt.difficulty; // Phase 1 attempts had no difficulty field

  const storage = fakeStorage({
    sneha_app_patient_profile: '{"id":"p1","name":"Test"}',
    sneha_app_activity_log_v1: JSON.stringify({ sessions: [session('s1')], attempts: [legacyAttempt] }),
    unrelated_key: 'not ours'
  });

  it('backs up every SNEHA key, imports the activity log and fills missing difficulty', async () => {
    const result = await migrateLocalStorage(db, storage, () => new Date('2026-10-22T00:00:00.000Z'));
    expect(result).toMatchObject({ ran: true, importedSessions: 1, importedAttempts: 1 });

    const [backup] = await db.backups.toArray();
    expect(Object.keys(backup.data).sort()).toEqual(['sneha_app_activity_log_v1', 'sneha_app_patient_profile']);
    expect(backup.reason).toBe('before-indexeddb-migration');

    const [imported] = await db.attempts.toArray();
    expect(imported.difficulty).toBe(2);
  });

  it('runs only once', async () => {
    await migrateLocalStorage(db, storage);
    const second = await migrateLocalStorage(db, storage);
    expect(second.ran).toBe(false);
    expect(await db.backups.count()).toBe(1);
  });

  it('keeps an unreadable activity log in the backup without importing it', async () => {
    const broken = fakeStorage({ sneha_app_activity_log_v1: '{not json' });
    const result = await migrateLocalStorage(db, broken);
    expect(result).toMatchObject({ ran: true, importedSessions: 0 });
    const [backup] = await db.backups.toArray();
    expect(backup.data.sneha_app_activity_log_v1).toBe('{not json');
  });

  it('exports local storage, IndexedDB records and previous backups', async () => {
    await migrateLocalStorage(db, storage);
    const exported = await exportLocalData(db, storage, () => new Date('2026-10-22T01:00:00.000Z'));
    expect(exported.format).toBe('sneha-local-backup');
    expect(exported.indexeddb.sessions).toHaveLength(1);
    expect(exported.previous_backups).toHaveLength(1);
    expect(exported.local_storage).not.toHaveProperty('unrelated_key');
  });
});
