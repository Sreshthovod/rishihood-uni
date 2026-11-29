import { CareRole, PatientProfileData } from '../../src/shared/schemas.js';
import {
  AttemptRecord, AuditEntry, AuthVerifier, ConversationTurnRecord, DataStore, MemoryRecord, ObservationRecord, PatientRow, SessionRecord, Stored,
  StoredMemory, StoredObservation, UpdateResult
} from '../ports.js';
import { ReportAggregate } from '../../src/shared/report/types.js';

/** In-memory DataStore with the same semantics as the Postgres schema. Tests only. */
export class MemoryStore implements DataStore {
  private seq = 0;
  patients = new Map<string, Stored<PatientRow>>();
  team = new Map<string, CareRole>(); // `${patientId}:${userId}`
  sessions = new Map<string, Stored<SessionRecord>>();
  attempts = new Map<string, Stored<AttemptRecord>>();
  observations = new Map<string, Stored<StoredObservation>>();
  memories = new Map<string, Stored<StoredMemory>>();
  conversationTurns = new Map<string, Stored<ConversationTurnRecord>>();
  /** Simulates a database without migration 0003. */
  conversationTableMissing = false;
  media = new Map<string, string>(); // media id -> patient id
  auditLog: AuditEntry[] = [];

  private now = () => new Date(Date.UTC(2026, 9, 22, 0, 0, this.seq)).toISOString();

  addMember(patientId: string, userId: string, role: CareRole) {
    this.team.set(`${patientId}:${userId}`, role);
  }

  async getRole(patientId: string, userId: string) {
    return this.team.get(`${patientId}:${userId}`) ?? null;
  }

  async listPatients(userId: string) {
    return [...this.team.entries()]
      .filter(([key]) => key.endsWith(`:${userId}`))
      .map(([key, role]) => ({ patient: this.patients.get(key.split(':')[0])!, role }));
  }

  async createPatient(id: string, profile: PatientProfileData, ownerId: string, timeZone = 'Asia/Kolkata') {
    if (this.patients.has(id)) return null;
    const at = this.now();
    const row = { id, profile, is_demo: false, time_zone: timeZone, version: 1, created_at: at, updated_at: at, change_seq: ++this.seq };
    this.patients.set(id, row);
    this.addMember(id, ownerId, 'owner');
    return row;
  }

  async getPatient(id: string) {
    return this.patients.get(id) ?? null;
  }

  async updatePatient(id: string, profile: PatientProfileData, baseVersion: number, timeZone?: string): Promise<UpdateResult> {
    const row = this.patients.get(id);
    if (!row) return { status: 'missing' };
    if (row.version !== baseVersion) return { status: 'conflict', row };
    const updated = { ...row, profile, time_zone: timeZone ?? row.time_zone, version: row.version + 1, updated_at: this.now(), change_seq: ++this.seq };
    this.patients.set(id, updated);
    return { status: 'updated', row: updated };
  }

  async getSessions(ids: string[]) {
    return new Map(ids.filter(id => this.sessions.has(id)).map(id => {
      const { change_seq: _seq, ...s } = this.sessions.get(id)!;
      return [id, s] as [string, SessionRecord];
    }));
  }

  async getAttempts(ids: string[]) {
    return new Map(ids.filter(id => this.attempts.has(id)).map(id => {
      const { change_seq: _seq, ...a } = this.attempts.get(id)!;
      return [id, a] as [string, AttemptRecord];
    }));
  }

  async insertSession(session: SessionRecord) {
    this.sessions.set(session.id, { ...session, change_seq: ++this.seq });
  }

  async closeSession(session: SessionRecord) {
    const existing = this.sessions.get(session.id)!;
    this.sessions.set(session.id, { ...existing, ended_at: session.ended_at, end_reason: session.end_reason, change_seq: ++this.seq });
  }

  async insertAttempt(attempt: AttemptRecord) {
    this.attempts.set(attempt.id, { ...attempt, change_seq: ++this.seq });
  }

  async getObservations(ids: string[]) {
    return new Map(ids.filter(id => this.observations.has(id)).map(id => {
      const { change_seq: _seq, ...o } = this.observations.get(id)!;
      return [id, o] as [string, StoredObservation];
    }));
  }

  async insertObservation(observation: ObservationRecord, authorId: string) {
    this.observations.set(observation.id, { ...observation, author_id: authorId, entered_at: this.now(), change_seq: ++this.seq });
  }

  async getConversationTurns(ids: string[]) {
    return new Map(ids.filter(id => this.conversationTurns.has(id)).map(id => {
      const { change_seq: _s, ...t } = this.conversationTurns.get(id)!;
      return [id, t] as [string, ConversationTurnRecord];
    }));
  }

  async insertConversationTurn(turn: ConversationTurnRecord) {
    if (this.conversationTableMissing) return false;
    this.conversationTurns.set(turn.id, { ...turn, change_seq: ++this.seq });
    return true;
  }

  async getMemories(ids: string[]) {
    return new Map(ids.filter(id => this.memories.has(id)).map(id => {
      const { change_seq: _seq, ...m } = this.memories.get(id)!;
      return [id, m] as [string, StoredMemory];
    }));
  }

  async insertMemory(memory: MemoryRecord) {
    const row = { ...memory, version: 1, updated_at: this.now() };
    this.memories.set(memory.id, { ...row, change_seq: ++this.seq });
    return row;
  }

  async updateMemory(memory: MemoryRecord, baseVersion: number) {
    const existing = this.memories.get(memory.id);
    if (!existing || existing.version !== baseVersion) return { status: 'conflict' as const };
    const row = { ...memory, version: baseVersion + 1, updated_at: this.now() };
    this.memories.set(memory.id, { ...row, change_seq: ++this.seq });
    return { status: 'updated' as const, row };
  }

  async getMediaPatients(ids: string[]) {
    return new Map(ids.filter(id => this.media.has(id)).map(id => [id, this.media.get(id)!] as [string, string]));
  }

  async changesSince(patientId: string, afterSeq: number, limit: number) {
    const pick = <T extends { patient_id: string; change_seq: number }>(rows: Iterable<T>) =>
      [...rows].filter(r => r.patient_id === patientId && r.change_seq > afterSeq).sort((a, b) => a.change_seq - b.change_seq).slice(0, limit);
    const patient = this.patients.get(patientId);
    return {
      patient: patient && patient.change_seq > afterSeq ? patient : null,
      sessions: pick(this.sessions.values()),
      attempts: pick(this.attempts.values()),
      observations: pick(this.observations.values()),
      memories: pick(this.memories.values()),
      conversationTurns: this.conversationTableMissing ? [] : pick(this.conversationTurns.values())
    };
  }

  reports = new Map<string, ReportAggregate>();

  async getPatientRecords(patientId: string, fromIso: string, toIso: string) {
    const inRange = (t: string) => Date.parse(t) >= Date.parse(fromIso) && Date.parse(t) < Date.parse(toIso);
    const strip = <T extends { change_seq: number }>({ change_seq: _s, ...rest }: T) => rest;
    const sessions = [...this.sessions.values()].filter(s => s.patient_id === patientId && inRange(s.started_at)).map(strip);
    const ids = new Set(sessions.map(s => s.id));
    return {
      sessions,
      attempts: [...this.attempts.values()].filter(a => ids.has(a.session_id)).map(strip),
      observations: [...this.observations.values()].filter(o => o.patient_id === patientId && inRange(o.observed_at)).map(strip)
    };
  }

  async getReport(id: string) {
    const r = this.reports.get(id);
    return r ? structuredClone(r) : null;
  }

  async saveReport(agg: ReportAggregate, baseUpdatedAt: string | null) {
    const stored = this.reports.get(agg.report.id);
    if (baseUpdatedAt === null) {
      if (stored) return 'exists' as const;
    } else {
      if (!stored || stored.report.updated_at !== baseUpdatedAt) return 'conflict' as const;
      // Same rules as the database: earlier versions and reviews are never rewritten.
      const unchanged = stored.versions.every((v, i) => JSON.stringify({ ...v, approval: null }) === JSON.stringify({ ...agg.versions[i], approval: null }))
        && stored.reviews.every((r, i) => JSON.stringify(r) === JSON.stringify(agg.reviews[i]))
        && stored.versions.every((v, i) => v.approval === null || JSON.stringify(v.approval) === JSON.stringify(agg.versions[i].approval));
      if (!unchanged) throw new Error('report versions and reviews are append-only');
    }
    const copy = structuredClone(agg);
    // Like the database trigger (set_change_seq), a change sets updated_at to the store's own clock.
    if (baseUpdatedAt !== null) { this.seq++; copy.report.updated_at = this.now(); }
    this.reports.set(agg.report.id, copy);
    return 'saved' as const;
  }

  async countAuditSince(actorId: string, action: string, sinceIso: string) {
    return this.auditLog.filter(e => e.actor_id === actorId && e.action === action && (e.at ?? this.now()) >= sinceIso).length;
  }

  async audit(entry: AuditEntry) {
    this.auditLog.push({ ...entry, at: entry.at ?? this.clock() });
  }

  /** Wall-clock time for audit entries (tests can replace it). */
  clock = () => new Date().toISOString();
}

/** Accepts tokens of the form "token-<userId>". */
export const fakeAuth: AuthVerifier = {
  async verify(token) {
    return token.startsWith('token-') ? { id: token.slice('token-'.length), email: null } : null;
  }
};
