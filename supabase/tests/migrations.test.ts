import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { asUser, createMigratedDb, migrationFiles } from './harness';

const OWNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CARER = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const STRANGER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PATIENT = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';

let db: PGlite;

beforeAll(async () => {
  db = await createMigratedDb();
  for (const id of [OWNER, CARER, STRANGER]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id, `${id.slice(0, 4)}@example.test`]);
  }
  await db.query(`select create_patient_with_owner($1, $2::jsonb, $3)`, [PATIENT, JSON.stringify({ name: 'Synthetic Patient' }), OWNER]);
  await db.query(`insert into care_team (patient_id, user_id, role) values ($1, $2, 'caregiver')`, [PATIENT, CARER]);
  await db.query(
    `insert into activity_sessions (id, patient_id, activity_type, difficulty, language, started_at) values ($1, $2, 'photo_recall', 1, 'as', now())`,
    [SESSION, PATIENT]
  );
}, 30_000);

describe('migrations', () => {
  it('are numbered and apply cleanly in order', () => {
    const files = migrationFiles();
    expect(files[0]).toBe('0001_init.sql');
    expect(files).toEqual([...files].sort());
  });

  it('create a profile row for each new auth user', async () => {
    const { rows } = await db.query<{ n: number }>('select count(*)::int as n from profiles');
    expect(rows[0].n).toBe(3);
  });

  it('create the patient and its owner together', async () => {
    const { rows } = await db.query<{ role: string }>('select role from care_team where patient_id = $1 and user_id = $2', [PATIENT, OWNER]);
    expect(rows[0].role).toBe('owner');
  });

  it('roll back the patient if the owner insert fails', async () => {
    const missingUser = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const other = '55555555-5555-4555-8555-555555555555';
    await expect(db.query(`select create_patient_with_owner($1, '{}'::jsonb, $2)`, [other, missingUser])).rejects.toThrow();
    const { rows } = await db.query('select 1 from patients where id = $1', [other]);
    expect(rows).toHaveLength(0);
  });

  it('enforce value constraints', async () => {
    await expect(db.query(
      `insert into activity_sessions (id, patient_id, activity_type, difficulty, language, started_at) values (gen_random_uuid(), $1, 'chess', 1, 'as', now())`,
      [PATIENT]
    )).rejects.toThrow(/check/i);
    await expect(db.query(
      `insert into care_team (patient_id, user_id, role) values ($1, $2, 'admin')`, [PATIENT, STRANGER]
    )).rejects.toThrow(/check/i);
  });

  it('advance the change sequence on update', async () => {
    const before = (await db.query<{ change_seq: string }>('select change_seq from activity_sessions where id = $1', [SESSION])).rows[0].change_seq;
    await db.query(`update activity_sessions set end_reason = 'completed', ended_at = now() where id = $1`, [SESSION]);
    const after = (await db.query<{ change_seq: string }>('select change_seq from activity_sessions where id = $1', [SESSION])).rows[0].change_seq;
    expect(BigInt(after)).toBeGreaterThan(BigInt(before));
  });
});

describe('row-level security', () => {
  it('lets care-team members read their patient', async () => {
    const rows = await asUser(db, CARER, async () => (await db.query('select id from patients')).rows);
    expect(rows).toHaveLength(1);
  });

  it('hides patients and activity from non-members and anonymous callers', async () => {
    for (const [user, role] of [[STRANGER, 'authenticated'], [null, 'anon']] as const) {
      const counts = await asUser(db, user, async () => ({
        patients: (await db.query('select id from patients')).rows.length,
        sessions: (await db.query('select id from activity_sessions')).rows.length,
        team: (await db.query('select patient_id from care_team')).rows.length
      }), role);
      expect(counts).toEqual({ patients: 0, sessions: 0, team: 0 });
    }
  });

  it('blocks direct writes from API roles, even for owners', async () => {
    await asUser(db, OWNER, async () => {
      await expect(db.query(`update patients set is_demo = true where id = $1`, [PATIENT])).resolves.toMatchObject({ affectedRows: 0 });
      await expect(db.query(`insert into audit_log (action, entity) values ('x', 'y')`)).rejects.toThrow(/row-level security/i);
    });
  });

  it('does not let API roles call the privileged patient-creation function', async () => {
    await asUser(db, OWNER, async () => {
      await expect(db.query(`select create_patient_with_owner(gen_random_uuid(), '{}'::jsonb, $1)`, [OWNER])).rejects.toThrow(/permission denied/i);
    });
  });
});
