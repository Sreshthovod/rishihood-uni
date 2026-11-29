import { describe, it, expect, beforeAll } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { asUser, createMigratedDb } from './harness';

const OWNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const STRANGER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const PATIENT = '11111111-1111-4111-8111-111111111111';
const OTHER_PATIENT = '66666666-6666-4666-8666-666666666666';
const SESSION = '22222222-2222-4222-8222-222222222222';
const ATTEMPT = '33333333-3333-4333-8333-333333333333';
const OBS = '44444444-4444-4444-8444-444444444444';

let db: PGlite;
const q = (sql: string, params: unknown[] = []) => db.query(sql, params);

beforeAll(async () => {
  db = await createMigratedDb();
  await q('insert into auth.users (id) values ($1), ($2)', [OWNER, STRANGER]);
  await q(`select create_patient_with_owner($1, '{}'::jsonb, $2)`, [PATIENT, OWNER]);
  await q(`select create_patient_with_owner($1, '{}'::jsonb, $2)`, [OTHER_PATIENT, STRANGER]);
  await q(`insert into activity_sessions (id, patient_id, activity_type, difficulty, language, started_at) values ($1, $2, 'photo_recall', 1, 'as', now())`, [SESSION, PATIENT]);
  await q(`insert into activity_attempts (id, session_id, patient_id, item_index, attempt_no, difficulty, outcome, response_ms, input_mode, responded_at)
           values ($1, $2, $3, 0, 1, 1, 'correct', 1500, 'tap', now())`, [ATTEMPT, SESSION, PATIENT]);
  await q(`insert into observations (id, patient_id, author_id, observed_at, category, note, source, kind)
           values ($1, $2, $3, now(), 'sleep', 'Slept poorly', 'typed', 'original')`, [OBS, PATIENT, OWNER]);
}, 30_000);

describe('patient time zone and activity versions', () => {
  it('defaults the patient time zone and session activity version', async () => {
    expect((await q('select time_zone from patients where id = $1', [PATIENT])).rows[0]).toEqual({ time_zone: 'Asia/Kolkata' });
    expect((await q('select activity_version from activity_sessions where id = $1', [SESSION])).rows[0]).toEqual({ activity_version: 1 });
  });

  it('seeds six prototype definitions (five games and the guided conversation) and rejects sessions for unknown versions', async () => {
    const { rows } = await q(`select count(*)::int as n from activity_definitions where version = 1 and review_status = 'prototype'`);
    expect(rows[0]).toEqual({ n: 6 });
    await expect(q(`insert into activity_sessions (id, patient_id, activity_type, activity_version, difficulty, language, started_at)
                    values (gen_random_uuid(), $1, 'photo_recall', 99, 1, 'as', now())`, [PATIENT])).rejects.toThrow(/foreign key/i);
  });

  it('freezes a definition version except for its review status', async () => {
    await expect(q(`update activity_definitions set instructions = 'changed' where activity_type = 'photo_recall' and version = 1`)).rejects.toThrow(/versioned/);
    await q(`update activity_definitions set review_status = 'reviewed' where activity_type = 'photo_recall' and version = 1`);
    await q(`update activity_definitions set review_status = 'prototype' where activity_type = 'photo_recall' and version = 1`);
  });
});

describe('append-only raw records', () => {
  it('rejects edits to attempts, observations and audit entries', async () => {
    await expect(q(`update activity_attempts set outcome = 'incorrect' where id = $1`, [ATTEMPT])).rejects.toThrow(/append-only/);
    await expect(q(`update observations set note = 'edited' where id = $1`, [OBS])).rejects.toThrow(/append-only/);
    await q(`insert into audit_log (action, entity) values ('test', 'x')`);
    await expect(q(`update audit_log set action = 'changed'`)).rejects.toThrow(/append-only/);
  });

  it('records corrections as new rows that point at the original', async () => {
    await q(`insert into observations (id, patient_id, author_id, observed_at, category, note, source, kind, supersedes_id)
             values (gen_random_uuid(), $1, $2, now(), 'sleep', 'Actually slept well', 'typed', 'correction', $3)`, [PATIENT, OWNER, OBS]);
    await expect(q(`insert into observations (id, patient_id, author_id, observed_at, category, source, kind)
                    values (gen_random_uuid(), $1, $2, now(), 'sleep', 'typed', 'correction')`, [PATIENT, OWNER])).rejects.toThrow(/check/i);
    await expect(q(`insert into observations (id, patient_id, author_id, observed_at, category, source, kind, supersedes_id)
                    values (gen_random_uuid(), $1, $2, now(), 'sleep', 'typed', 'original', $3)`, [PATIENT, OWNER, OBS])).rejects.toThrow(/check/i);
  });

  it('still allows erasing a whole patient', async () => {
    const tmp = '77777777-7777-4777-8777-777777777777';
    const s = '88888888-8888-4888-8888-888888888888';
    await q(`select create_patient_with_owner($1, '{}'::jsonb, $2)`, [tmp, OWNER]);
    await q(`insert into activity_sessions (id, patient_id, activity_type, difficulty, language, started_at) values ($1, $2, 'photo_recall', 1, 'as', now())`, [s, tmp]);
    await q(`insert into activity_attempts (id, session_id, patient_id, item_index, attempt_no, difficulty, outcome, input_mode, responded_at)
             values (gen_random_uuid(), $1, $2, 0, 1, 1, 'skipped', 'tap', now())`, [s, tmp]);
    await q('delete from patients where id = $1', [tmp]);
    expect((await q('select 1 from activity_attempts where patient_id = $1', [tmp])).rows).toHaveLength(0);
  });
});

describe('report workflow constraints', () => {
  const REPORT = '99999999-9999-4999-8999-999999999999';
  const VERSION = 'abababab-abab-4bab-8bab-abababababab';
  const CLAIM = 'cdcdcdcd-cdcd-4dcd-8dcd-cdcdcdcdcdcd';

  beforeAll(async () => {
    await q(`insert into reports (id, patient_id, period_start, period_end, status) values ($1, $2, '2026-10-01', '2026-10-21', 'draft')`, [REPORT, PATIENT]);
    await q(`insert into report_versions (id, report_id, patient_id, version_no, content, generated_by) values ($1, $2, $3, 1, '{"sections":[]}', 'template')`, [VERSION, REPORT, PATIENT]);
    await q(`insert into report_claims (id, report_version_id, patient_id, seq, text, kind, evidence)
             values ($1, $2, $3, 0, 'Completed 3 sessions.', 'measured', '[{"type":"session","id":"x"}]')`, [CLAIM, VERSION, PATIENT]);
  });

  it('keeps version content immutable and allows approval exactly once', async () => {
    await expect(q(`update report_versions set content = '{}' where id = $1`, [VERSION])).rejects.toThrow(/immutable/);
    await q(`update report_versions set approved_by = $2, approved_at = now() where id = $1`, [VERSION, OWNER]);
    await expect(q(`update report_versions set approved_by = $2, approved_at = now() + interval '1 day' where id = $1`, [VERSION, OWNER])).rejects.toThrow(/approval/);
  });

  it('requires a correction for incorrect or partly accurate verdicts', async () => {
    await q(`insert into claim_reviews (id, claim_id, patient_id, reviewer_id, review_round, verdict) values (gen_random_uuid(), $1, $2, $3, 1, 'accurate')`, [CLAIM, PATIENT, OWNER]);
    await expect(q(`insert into claim_reviews (id, claim_id, patient_id, reviewer_id, review_round, verdict) values (gen_random_uuid(), $1, $2, $3, 1, 'incorrect')`, [CLAIM, PATIENT, OWNER])).rejects.toThrow(/check/i);
    await expect(q(`update claim_reviews set verdict = 'incorrect'`)).rejects.toThrow(/append-only/);
  });
});

describe('session plans and Memory Bank', () => {
  it('makes plan generation idempotent for identical inputs', async () => {
    const hash = 'a'.repeat(64);
    const insert = () => q(`insert into session_plans (id, patient_id, plan_date, algorithm_version, inputs_hash, inputs, items, explanation)
                            values (gen_random_uuid(), $1, '2026-10-22', 'v1', $2, '{}', '[]', '{}')`, [PATIENT, hash]);
    await insert();
    await expect(insert()).rejects.toThrow(/unique/i);
  });

  it('validates memory fields and only shows memories to the care team', async () => {
    await q(`insert into memories (id, patient_id, type, title, language, source, confirmation_state)
             values (gen_random_uuid(), $1, 'place', 'Tea garden (synthetic)', 'as', 'caregiver', 'caregiver_confirmed')`, [PATIENT]);
    await expect(q(`insert into memories (id, patient_id, type, title, language, source, confirmation_state)
                    values (gen_random_uuid(), $1, 'place', '', 'as', 'caregiver', 'caregiver_confirmed')`, [PATIENT])).rejects.toThrow(/check/i);

    const ownerSees = await asUser(db, OWNER, async () => (await q('select id from memories')).rows.length);
    const strangerSees = await asUser(db, STRANGER, async () => (await q('select id from memories where patient_id = $1', [PATIENT])).rows.length);
    expect(ownerSees).toBe(1);
    expect(strangerSees).toBe(0);
  });

  it('rejects oversized or unsupported media references', async () => {
    const sha = 'b'.repeat(64);
    await expect(q(`insert into media (id, patient_id, storage_path, mime_type, byte_size, sha256) values (gen_random_uuid(), $1, 'p/x.gif', 'image/gif', 10, $2)`, [PATIENT, sha])).rejects.toThrow(/check/i);
    await expect(q(`insert into media (id, patient_id, storage_path, mime_type, byte_size, sha256) values (gen_random_uuid(), $1, 'p/x.jpg', 'image/jpeg', 20000000, $2)`, [PATIENT, sha])).rejects.toThrow(/check/i);
  });
});

describe('synthetic seed', () => {
  it('applies on a fresh database, twice, and marks the patient as demo', async () => {
    const { readFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const seed = readFileSync(join(__dirname, '..', 'seed.sql'), 'utf8');
    const fresh = await createMigratedDb();
    await fresh.exec(seed);
    await fresh.exec(seed);
    const { rows } = await fresh.query<{ is_demo: boolean; memories: number; observations: number }>(
      `select p.is_demo,
              (select count(*)::int from memories m where m.patient_id = p.id) as memories,
              (select count(*)::int from observations o where o.patient_id = p.id) as observations
       from patients p`
    );
    expect(rows).toEqual([{ is_demo: true, memories: 2, observations: 1 }]);
  });
});

describe('Prompt 6 recording columns', () => {
  it('accepts conversation sessions and non-scorable outcomes, and rejects unknown outcomes', async () => {
    const s = 'f0f0f0f0-f0f0-4f0f-8f0f-f0f0f0f0f0f0';
    await q(`insert into activity_sessions (id, patient_id, activity_type, difficulty, language, started_at) values ($1, $2, 'conversation', 1, 'as', now())`, [s, PATIENT]);
    for (const outcome of ['unscorable', 'recognition_failed']) {
      await q(`insert into activity_attempts (id, session_id, patient_id, item_index, attempt_no, difficulty, outcome, input_mode, responded_at, caregiver_assisted, was_offline)
               values (gen_random_uuid(), $1, $2, 0, 1, 1, $3, 'voice', now(), true, true)`, [s, PATIENT, outcome]);
    }
    await expect(q(`insert into activity_attempts (id, session_id, patient_id, item_index, attempt_no, difficulty, outcome, input_mode, responded_at)
                    values (gen_random_uuid(), $1, $2, 1, 1, 1, 'wrong-ish', 'tap', now())`, [s, PATIENT])).rejects.toThrow(/check/i);
    const def = await q(`select scoring_method from activity_definitions where activity_type = 'conversation'`);
    expect(def.rows).toEqual([{ scoring_method: 'mixed' }]);
  });
});
