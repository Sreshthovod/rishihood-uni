import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { asUser, createMigratedDb } from './harness';

const OWNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const STRANGER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PATIENT = '11111111-1111-4111-8111-111111111111';
const TURN = '77777777-7777-4777-8777-777777777777';

let db: PGlite;
const q = (sql: string, params: unknown[] = []) => db.query(sql, params);

beforeAll(async () => {
  db = await createMigratedDb();
  await q('insert into auth.users (id) values ($1), ($2)', [OWNER, STRANGER]);
  await q(`select create_patient_with_owner($1, '{}'::jsonb, $2)`, [PATIENT, OWNER]);
  await q(`insert into conversation_turns (id, patient_id, question_id, turn_no, speaker, text, source, mood, at, recorded_by)
           values ($1, $2, 'rule:family:f1:as', 0, 'patient', 'She makes pitha.', 'gemini', 'positive', now(), $3)`, [TURN, PATIENT, OWNER]);
}, 30_000);

describe('conversation turns (0003)', () => {
  it('are append-only and checked', async () => {
    await expect(q(`update conversation_turns set text = 'edited' where id = $1`, [TURN])).rejects.toThrow(/append-only/);
    await expect(q(`insert into conversation_turns (id, patient_id, question_id, turn_no, speaker, text, source, at)
                    values (gen_random_uuid(), $1, 'q', 0, 'robot', 'x', 'app', now())`, [PATIENT])).rejects.toThrow(/check/i);
    await expect(q(`insert into conversation_turns (id, patient_id, question_id, turn_no, speaker, text, source, at)
                    values (gen_random_uuid(), $1, 'q', 0, 'patient', '', 'app', now())`, [PATIENT])).rejects.toThrow(/check/i);
  });

  it('are readable only by the care team', async () => {
    expect(await asUser(db, OWNER, async () => (await q('select id from conversation_turns')).rows.length)).toBe(1);
    expect(await asUser(db, STRANGER, async () => (await q('select id from conversation_turns')).rows.length)).toBe(0);
    expect(await asUser(db, null, async () => (await q('select id from conversation_turns')).rows.length, 'anon')).toBe(0);
  });

  it('are removed with the patient', async () => {
    await q('delete from patients where id = $1', [PATIENT]);
    expect((await q('select count(*)::int as n from conversation_turns')).rows[0]).toEqual({ n: 0 });
  });
});
