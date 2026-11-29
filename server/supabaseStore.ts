import { SupabaseClient } from '@supabase/supabase-js';
import { CareRole, PatientProfileData } from '../src/shared/schemas.js';
import {
  AttemptRecord, AuditEntry, AuthVerifier, ConversationTurnRecord, DataStore, MemoryRecord, ObservationRecord, PatientRow, SessionRecord, Stored,
  StoredMemory, StoredObservation, UpdateResult
} from './ports.js';
import { ClaimReview, EvidenceSnapshot, Report, ReportAggregate, ReportVersion } from '../src/shared/report/types.js';

/** Postgres-backed DataStore. Uses the service-role client, so every call must already be authorized by a handler. */

const PATIENT_COLUMNS = 'id, profile, is_demo, time_zone, version, created_at, updated_at, change_seq';
const SESSION_COLUMNS = 'id, patient_id, activity_type, activity_version, difficulty, language, started_at, ended_at, end_reason, end_detail';
const ATTEMPT_COLUMNS = 'id, session_id, patient_id, item_index, attempt_no, content_id, content_version, difficulty, outcome, response_ms, hints_used, input_mode, asr_confidence, caregiver_assisted, was_offline, responded_at';
const OBSERVATION_COLUMNS = 'id, patient_id, observed_at, category, severity, note, source, kind, supersedes_id, author_id, entered_at';
const MEMORY_COLUMNS = 'id, patient_id, type, title, description, tags, language, media_id, person_name, relationship, event_date, source, confirmation_state, excluded, exclusion_reason, review_due, deleted_at, version, updated_at';
const UNIQUE_VIOLATION = '23505';
const TURN_COLUMNS = 'id, patient_id, session_id, question_id, turn_no, speaker, text, source, mood, at';
/** Postgres "relation does not exist" / PostgREST "table not found": migration 0003 not applied yet. */
const missingTable = (e: { code?: string; message?: string } | null) =>
  Boolean(e && (e.code === '42P01' || e.code === 'PGRST205' || /does not exist|could not find the table/i.test(e.message ?? '')));

function check<T>(result: { data: T; error: { message: string; code?: string } | null }): T {
  if (result.error) throw new Error(`Database error (${result.error.code ?? 'unknown'}): ${result.error.message}`);
  return result.data;
}

export function createSupabaseAuthVerifier(client: SupabaseClient): AuthVerifier {
  return {
    async verify(accessToken) {
      const { data, error } = await client.auth.getUser(accessToken);
      if (error || !data.user) return null;
      return { id: data.user.id, email: data.user.email ?? null };
    }
  };
}

export function createSupabaseStore(db: SupabaseClient): DataStore {
  const getPatient = async (id: string) =>
    check(await db.from('patients').select(PATIENT_COLUMNS).eq('id', id).is('deleted_at', null).maybeSingle()) as Stored<PatientRow> | null;

  return {
    async getRole(patientId, userId) {
      const row = check(await db.from('care_team').select('role').eq('patient_id', patientId).eq('user_id', userId).maybeSingle());
      return (row?.role as CareRole | undefined) ?? null;
    },

    async listPatients(userId) {
      const rows = check(await db.from('care_team').select(`role, patients!inner(${PATIENT_COLUMNS}, deleted_at)`).eq('user_id', userId));
      return (rows as unknown as { role: CareRole; patients: PatientRow & { deleted_at: string | null } }[])
        .filter(r => r.patients.deleted_at === null)
        .map(r => ({ patient: r.patients, role: r.role }));
    },

    async createPatient(id, profile, ownerId, timeZone) {
      const { data, error } = await db.rpc('create_patient_with_owner', {
        p_id: id, p_profile: profile, p_owner: ownerId, ...(timeZone ? { p_time_zone: timeZone } : {})
      });
      if (error?.code === UNIQUE_VIOLATION) return null;
      if (error) throw new Error(`Database error (${error.code}): ${error.message}`);
      return data as PatientRow;
    },

    getPatient,

    async updatePatient(id: string, profile: PatientProfileData, baseVersion: number, timeZone?: string): Promise<UpdateResult> {
      // Conditional update: succeeds only if nobody changed the row since `baseVersion`.
      const updated = check(await db.from('patients')
        .update({ profile, version: baseVersion + 1, ...(timeZone ? { time_zone: timeZone } : {}) })
        .eq('id', id).eq('version', baseVersion).is('deleted_at', null)
        .select(PATIENT_COLUMNS).maybeSingle()) as PatientRow | null;
      if (updated) return { status: 'updated', row: updated };
      const current = await getPatient(id);
      return current ? { status: 'conflict', row: current } : { status: 'missing' };
    },

    async getSessions(ids) {
      if (ids.length === 0) return new Map();
      const rows = check(await db.from('activity_sessions').select(SESSION_COLUMNS).in('id', ids)) as SessionRecord[];
      return new Map(rows.map(r => [r.id, r]));
    },

    async getAttempts(ids) {
      if (ids.length === 0) return new Map();
      const rows = check(await db.from('activity_attempts').select(ATTEMPT_COLUMNS).in('id', ids)) as AttemptRecord[];
      return new Map(rows.map(r => [r.id, r]));
    },

    async insertSession(session, recordedBy) {
      check(await db.from('activity_sessions').insert({ ...session, recorded_by: recordedBy }));
    },

    async closeSession(session) {
      // Only an open session can be closed; a concurrent close leaves the first one in place.
      check(await db.from('activity_sessions')
        .update({ ended_at: session.ended_at, end_reason: session.end_reason })
        .eq('id', session.id).is('end_reason', null));
    },

    async insertAttempt(attempt, recordedBy) {
      check(await db.from('activity_attempts').insert({ ...attempt, recorded_by: recordedBy }));
    },

    async getObservations(ids) {
      if (ids.length === 0) return new Map();
      const rows = check(await db.from('observations').select(OBSERVATION_COLUMNS).in('id', ids)) as StoredObservation[];
      return new Map(rows.map(r => [r.id, r]));
    },

    async insertObservation(observation: ObservationRecord, authorId: string) {
      check(await db.from('observations').insert({ ...observation, author_id: authorId }));
    },

    async getConversationTurns(ids) {
      if (ids.length === 0) return new Map();
      const { data, error } = await db.from('conversation_turns').select(TURN_COLUMNS).in('id', ids);
      if (missingTable(error)) return new Map();
      if (error) throw new Error(`Database error (${error.code ?? 'unknown'}): ${error.message}`);
      return new Map((data as ConversationTurnRecord[]).map(r => [r.id, r]));
    },

    async insertConversationTurn(turn, recordedBy) {
      const { error } = await db.from('conversation_turns').insert({ ...turn, recorded_by: recordedBy });
      if (missingTable(error)) return false;
      if (error) throw new Error(`Database error (${error.code ?? 'unknown'}): ${error.message}`);
      return true;
    },

    async getMemories(ids) {
      if (ids.length === 0) return new Map();
      const rows = check(await db.from('memories').select(MEMORY_COLUMNS).in('id', ids)) as StoredMemory[];
      return new Map(rows.map(r => [r.id, r]));
    },

    async insertMemory(memory: MemoryRecord, createdBy: string) {
      return check(await db.from('memories').insert({ ...memory, created_by: createdBy }).select(MEMORY_COLUMNS).single()) as StoredMemory;
    },

    async updateMemory(memory: MemoryRecord, baseVersion: number) {
      const { id: _id, patient_id: _p, ...fields } = memory;
      const row = check(await db.from('memories')
        .update({ ...fields, version: baseVersion + 1 })
        .eq('id', memory.id).eq('patient_id', memory.patient_id).eq('version', baseVersion)
        .select(MEMORY_COLUMNS).maybeSingle()) as StoredMemory | null;
      return row ? { status: 'updated' as const, row } : { status: 'conflict' as const };
    },

    async getMediaPatients(ids) {
      if (ids.length === 0) return new Map();
      const rows = check(await db.from('media').select('id, patient_id').in('id', ids).is('deleted_at', null)) as { id: string; patient_id: string }[];
      return new Map(rows.map(r => [r.id, r.patient_id]));
    },

    async changesSince(patientId, afterSeq, limit) {
      const [patient, sessions, attempts, observations, memories, turns] = await Promise.all([
        db.from('patients').select(PATIENT_COLUMNS).eq('id', patientId).gt('change_seq', afterSeq).maybeSingle(),
        db.from('activity_sessions').select(`${SESSION_COLUMNS}, change_seq`).eq('patient_id', patientId).gt('change_seq', afterSeq).order('change_seq').limit(limit),
        db.from('activity_attempts').select(`${ATTEMPT_COLUMNS}, change_seq`).eq('patient_id', patientId).gt('change_seq', afterSeq).order('change_seq').limit(limit),
        db.from('observations').select(`${OBSERVATION_COLUMNS}, change_seq`).eq('patient_id', patientId).gt('change_seq', afterSeq).order('change_seq').limit(limit),
        db.from('memories').select(`${MEMORY_COLUMNS}, change_seq`).eq('patient_id', patientId).gt('change_seq', afterSeq).order('change_seq').limit(limit),
        db.from('conversation_turns').select(`${TURN_COLUMNS}, change_seq`).eq('patient_id', patientId).gt('change_seq', afterSeq).order('change_seq').limit(limit)
      ]);
      return {
        patient: check(patient) as Stored<PatientRow> | null,
        sessions: check(sessions) as Stored<SessionRecord>[],
        attempts: check(attempts) as Stored<AttemptRecord>[],
        observations: check(observations) as Stored<StoredObservation>[],
        memories: check(memories) as Stored<StoredMemory>[],
        // Until migration 0003 is applied the table is missing: sync everything else as before
        conversationTurns: missingTable(turns.error) ? [] : (check(turns) as Stored<ConversationTurnRecord>[])
      };
    },

    async getPatientRecords(patientId, fromIso, toIso) {
      const sessions = check(await db.from('activity_sessions').select(SESSION_COLUMNS)
        .eq('patient_id', patientId).gte('started_at', fromIso).lt('started_at', toIso).limit(10_000)) as SessionRecord[];
      const ids = sessions.map(x => x.id);
      const attempts: AttemptRecord[] = [];
      for (let i = 0; i < ids.length; i += 200) {
        attempts.push(...(check(await db.from('activity_attempts').select(ATTEMPT_COLUMNS).in('session_id', ids.slice(i, i + 200))) as AttemptRecord[]));
      }
      const observations = check(await db.from('observations').select(OBSERVATION_COLUMNS)
        .eq('patient_id', patientId).gte('observed_at', fromIso).lt('observed_at', toIso).limit(5_000)) as StoredObservation[];
      return { sessions, attempts, observations };
    },

    async getReport(id) {
      const row = check(await db.from('reports').select('id, patient_id, period_start, period_end, status, snapshot_id, created_by, created_at, updated_at')
        .eq('id', id).maybeSingle()) as { id: string; patient_id: string; period_start: string; period_end: string; status: Report['status']; snapshot_id: string; created_by: string; created_at: string; updated_at: string } | null;
      if (!row) return null;
      const snap = check(await db.from('metric_snapshots').select('metrics').eq('id', row.snapshot_id).single()) as { metrics: { snapshot: EvidenceSnapshot; failure?: string } };
      const versionRows = check(await db.from('report_versions').select('id, content, approved_by, approved_at').eq('report_id', id).order('version_no')) as
        { id: string; content: Omit<ReportVersion, 'approval'>; approved_by: string | null; approved_at: string | null }[];
      const versions: ReportVersion[] = versionRows.map(v => ({
        ...v.content,
        approval: v.approved_by && v.approved_at ? { by: v.approved_by, at: v.approved_at, content_hash: v.content.content_hash } : null
      }));
      const claimVersion = new Map(versions.flatMap(v => v.claims.map(c => [c.id, v.id] as const)));
      const claimIds = [...claimVersion.keys()];
      const reviews: ClaimReview[] = [];
      for (let i = 0; i < claimIds.length; i += 200) {
        const rows = check(await db.from('claim_reviews').select('id, claim_id, patient_id, reviewer_id, review_round, verdict, correction, reviewed_at')
          .in('claim_id', claimIds.slice(i, i + 200))) as Omit<ClaimReview, 'version_id'>[];
        reviews.push(...rows.map(r => ({ ...r, version_id: claimVersion.get(r.claim_id)! })));
      }
      reviews.sort((a, b) => a.reviewed_at.localeCompare(b.reviewed_at) || a.id.localeCompare(b.id));
      return {
        report: {
          id: row.id, patient_id: row.patient_id, period: { from: row.period_start, to: row.period_end }, status: row.status,
          snapshot_id: row.snapshot_id, created_by: row.created_by, created_at: row.created_at, updated_at: row.updated_at,
          ...(snap.metrics.failure ? { failure: snap.metrics.failure } : {})
        },
        snapshot: snap.metrics.snapshot, versions, reviews
      };
    },

    /**
     * Not one database transaction (PostgREST): child rows are written idempotently, and the
     * report row is written or claimed first. A new report is removed again if its children fail;
     * changes claim the report row with a conditional update, so a conflicting request writes nothing.
     */
    async saveReport(agg: ReportAggregate, baseUpdatedAt: string | null) {
      const r = agg.report;
      const writeChildren = async (versions: ReportVersion[], reviews: ClaimReview[]) => {
        if (versions.length) {
          check(await db.from('report_versions').upsert(versions.map(v => {
            const { approval: _a, ...content } = v;
            return {
              id: v.id, report_id: v.report_id, patient_id: v.patient_id, version_no: v.version_no, content,
              generated_by: v.drafter.kind, model_id: v.drafter.model_id, prompt_version: v.drafter.prompt_version, created_at: v.created_at
            };
          }), { onConflict: 'id', ignoreDuplicates: true }));
          const claims = versions.flatMap(v => v.claims.map(c => ({
            id: c.id, report_version_id: v.id, patient_id: v.patient_id, seq: c.seq, text: c.text, kind: c.kind, evidence: c.evidence
          })));
          if (claims.length) check(await db.from('report_claims').upsert(claims, { onConflict: 'id', ignoreDuplicates: true }));
        }
        if (reviews.length) {
          check(await db.from('claim_reviews').upsert(reviews.map(({ version_id: _v, ...rv }) => rv), { onConflict: 'id', ignoreDuplicates: true }));
        }
        for (const v of agg.versions.filter(x => x.approval)) {
          // Approval is recorded once; the database refuses to change it afterwards.
          check(await db.from('report_versions').update({ approved_by: v.approval!.by, approved_at: v.approval!.at }).eq('id', v.id).is('approved_at', null));
        }
      };

      if (baseUpdatedAt === null) {
        if (check(await db.from('reports').select('id').eq('id', r.id).maybeSingle())) return 'exists';
        check(await db.from('metric_snapshots').upsert({
          id: agg.snapshot.id, patient_id: r.patient_id, period_start: r.period.from, period_end: r.period.to, time_zone: agg.snapshot.time_zone,
          formula_version: agg.snapshot.formula_version, metrics: { snapshot: agg.snapshot, ...(r.failure ? { failure: r.failure } : {}) },
          source_change_seq: 0, computed_at: agg.snapshot.created_at, computed_by: r.created_by
        }, { onConflict: 'id', ignoreDuplicates: true }));
        // Versions reference the report row, so it is written first; if a child row then fails,
        // the report is removed again (versions, claims and reviews cascade with it).
        const { error } = await db.from('reports').insert({
          id: r.id, patient_id: r.patient_id, period_start: r.period.from, period_end: r.period.to, status: r.status,
          snapshot_id: agg.snapshot.id, created_by: r.created_by, created_at: r.created_at, updated_at: r.updated_at
        });
        if (error?.code === UNIQUE_VIOLATION) return 'exists';
        if (error) throw new Error(`Database error (${error.code}): ${error.message}`);
        try {
          await writeChildren(agg.versions, agg.reviews);
        } catch (e) {
          await db.from('reports').delete().eq('id', r.id);
          throw e;
        }
        return 'saved';
      }

      const claimed = check(await db.from('reports').update({ status: r.status, updated_at: r.updated_at })
        .eq('id', r.id).eq('updated_at', baseUpdatedAt).select('id').maybeSingle());
      if (!claimed) return 'conflict';
      const stored = await this.getReport(r.id);
      const knownVersions = new Set(stored?.versions.map(v => v.id));
      const knownReviews = new Set(stored?.reviews.map(x => x.id));
      await writeChildren(agg.versions.filter(v => !knownVersions.has(v.id)), agg.reviews.filter(x => !knownReviews.has(x.id)));
      return 'saved';
    },

    async countAuditSince(actorId, action, sinceIso) {
      const { count, error } = await db.from('audit_log').select('id', { count: 'exact', head: true })
        .eq('actor_id', actorId).eq('action', action).gte('at', sinceIso);
      if (error) throw new Error(`Database error (${error.code ?? 'unknown'}): ${error.message}`);
      return count ?? 0;
    },

    async audit(entry: AuditEntry) {
      check(await db.from('audit_log').insert(entry));
    }
  };
}
