import { ActivityAttempt, ActivityLog, ActivitySession, AttemptOutcome, RecordedActivityType, SessionEndReason } from './activityLog';

export interface RecorderDeps {
  patientId: () => string;
  language: () => string;
  now: () => number;
  newId: () => string;
  saveSession: (s: ActivitySession) => void;
  saveAttempt: (a: ActivityAttempt) => void;
  /** Version of the activity definition being played (domain/activityLibrary.ts). */
  activityVersion?: number;
  /** Whether the device is offline right now (recorded on each attempt). */
  isOffline?: () => boolean;
  /** An open session of this activity to continue after a reload, if any. */
  resume?: () => { session: ActivitySession; nextIndex: number } | null;
}

interface CurrentItem {
  key: string;
  index: number;
  contentId: string | null;
  contentVersion: string | null;
  difficulty: number;
  presentedAt: number;
  lastEventAt: number;
  attempts: number;
  hints: number;
  /** No further attempts are recorded once an item is answered, skipped or timed out. */
  done: boolean;
  caregiverAssisted: boolean;
}

/** An unanswered item shown for less than this is not treated as abandoned (accidental open, StrictMode remount). */
const MIN_PRESENTED_MS_FOR_ABANDON = 2000;
/** An open session is resumable after a reload if its last activity was within this window. */
export const RESUME_WINDOW_MS = 30 * 60 * 1000;

type ResponseOutcome = Extract<AttemptOutcome, 'correct' | 'incorrect' | 'unscorable' | 'recognition_failed'>;

/**
 * Records one activity session: every answer (right, wrong, unscorable or not understood),
 * skips, timeouts, hints, caregiver help, breaks, and how it ended.
 * The session is stored lazily, on the first recorded event or a genuine abandonment,
 * so opening and immediately closing an activity leaves no record.
 */
export class ActivitySessionRecorder {
  private session: ActivitySession | null = null;
  private stored = false;
  private item: CurrentItem | null = null;
  private nextIndex = 0;
  private pausedAt: number | null = null;

  constructor(private readonly activityType: RecordedActivityType, private readonly deps: RecorderDeps) {}

  /** Call when a question is shown. `key` must change for each new question within a session. */
  present(key: string, contentId: string | null, difficulty: number, contentVersion: string | null = null): void {
    if (this.item?.key === key) return;
    const now = this.deps.now();
    if (!this.session) this.openSession(now, difficulty);
    // A replaced item that was never answered was not seen long enough to count; reuse its index.
    const index = this.item && this.item.attempts === 0 ? this.item.index : this.nextIndex++;
    this.item = {
      key, index, contentId, contentVersion, difficulty, presentedAt: now, lastEventAt: now,
      attempts: 0, hints: 0, done: false, caregiverAssisted: false
    };
  }

  hint(): void {
    if (this.item) this.item.hints++;
  }

  /** The caregiver helped with the current question; its answers are kept out of accuracy. */
  markCaregiverAssisted(): void {
    if (this.item) this.item.caregiverAssisted = true;
  }

  /** Objectively scorable answer. */
  answer(correct: boolean, inputMode: 'tap' | 'voice' = 'tap', asrConfidence: number | null = null): void {
    this.respond(correct ? 'correct' : 'incorrect', { inputMode, asrConfidence });
  }

  /**
   * Records a response. correct/unscorable finish the item; incorrect and
   * recognition_failed allow another try. Responses after the item is finished are ignored
   * (e.g. a repeated voice command).
   */
  respond(outcome: ResponseOutcome, opts: { inputMode?: 'tap' | 'voice'; asrConfidence?: number | null } = {}): void {
    const item = this.item;
    if (!item || !this.session || item.done) return;
    const now = this.deps.now();
    this.writeAttempt(outcome, now - item.lastEventAt, opts.inputMode ?? 'tap', opts.asrConfidence ?? null, now);
    item.lastEventAt = now;
    item.done = outcome === 'correct' || outcome === 'unscorable';
  }

  /** The patient chose to skip this question. Not a wrong answer. */
  skip(): void {
    this.endItemWithoutAnswer('skipped');
  }

  /** No answer within the activity's waiting time. Not a wrong answer. */
  timeout(): void {
    this.endItemWithoutAnswer('timeout');
  }

  /** Start of a break: time until resume() is not counted as response time. */
  pause(): void {
    if (this.pausedAt === null) this.pausedAt = this.deps.now();
  }

  resume(): void {
    if (this.pausedAt === null) return;
    const paused = this.deps.now() - this.pausedAt;
    this.pausedAt = null;
    if (this.item) {
      this.item.presentedAt += paused;
      this.item.lastEventAt += paused;
    }
  }

  complete(): void {
    this.close('completed');
  }

  /** Call on unmount, or to end early. Ends an open session as abandoned. */
  dispose(): void {
    if (!this.session) return;
    if (this.pausedAt !== null) this.resume();
    const item = this.item;
    const now = this.deps.now();
    const unanswered = item !== null && item.attempts === 0;
    if (unanswered && (this.stored || now - item.presentedAt >= MIN_PRESENTED_MS_FOR_ABANDON)) {
      this.writeAttempt('abandoned', null, 'tap', null, now);
    }
    this.close('abandoned');
  }

  private endItemWithoutAnswer(outcome: 'skipped' | 'timeout'): void {
    const item = this.item;
    if (!item || !this.session || item.done) return;
    this.writeAttempt(outcome, null, 'tap', null, this.deps.now());
    item.done = true;
  }

  private openSession(now: number, difficulty: number): void {
    this.item = null;
    this.nextIndex = 0;
    const resumed = this.deps.resume?.() ?? null;
    if (resumed && resumed.session.activity_type === this.activityType && resumed.session.patient_id === this.deps.patientId()) {
      this.session = resumed.session;
      this.stored = true;
      this.nextIndex = resumed.nextIndex;
      return;
    }
    this.session = {
      id: this.deps.newId(),
      patient_id: this.deps.patientId(),
      activity_type: this.activityType,
      activity_version: this.deps.activityVersion ?? 1,
      difficulty,
      language: this.deps.language(),
      started_at: new Date(now).toISOString(),
      ended_at: null,
      end_reason: null,
      end_detail: null
    };
    this.stored = false;
  }

  private writeAttempt(outcome: AttemptOutcome, responseMs: number | null, inputMode: 'tap' | 'voice', asrConfidence: number | null, now: number): void {
    const session = this.session!;
    const item = this.item!;
    if (!this.stored) {
      this.deps.saveSession(session);
      this.stored = true;
    }
    item.attempts++;
    this.deps.saveAttempt({
      id: this.deps.newId(),
      session_id: session.id,
      patient_id: session.patient_id,
      item_index: item.index,
      attempt_no: item.attempts,
      content_id: item.contentId,
      content_version: item.contentVersion,
      difficulty: item.difficulty,
      outcome,
      response_ms: responseMs,
      hints_used: item.hints,
      input_mode: inputMode,
      asr_confidence: asrConfidence,
      caregiver_assisted: item.caregiverAssisted,
      was_offline: this.deps.isOffline?.() ?? false,
      responded_at: new Date(now).toISOString()
    });
  }

  private close(reason: SessionEndReason): void {
    if (this.session && this.stored) {
      this.deps.saveSession({ ...this.session, ended_at: new Date(this.deps.now()).toISOString(), end_reason: reason });
    }
    this.session = null;
    this.stored = false;
    this.item = null;
    this.pausedAt = null;
  }
}

/** Time of the last recorded event of a session (last attempt, else its start). */
function lastActivityMs(log: ActivityLog, session: ActivitySession): number {
  let last = Date.parse(session.started_at);
  for (const a of log.attempts) {
    if (a.session_id === session.id) last = Math.max(last, Date.parse(a.responded_at));
  }
  return last;
}

/** An open session of this activity, active within the resume window, to continue after a reload. */
export function findResumableSession(
  log: ActivityLog, patientId: string, activityType: RecordedActivityType, nowMs: number, windowMs = RESUME_WINDOW_MS
): { session: ActivitySession; nextIndex: number } | null {
  const candidates = log.sessions
    .filter(s => s.end_reason === null && s.patient_id === patientId && s.activity_type === activityType)
    .map(s => ({ s, last: lastActivityMs(log, s) }))
    .filter(c => nowMs - c.last <= windowMs)
    .sort((a, b) => b.last - a.last);
  if (candidates.length === 0) return null;
  const session = candidates[0].s;
  const maxIndex = log.attempts.filter(a => a.session_id === session.id).reduce((m, a) => Math.max(m, a.item_index), -1);
  return { session, nextIndex: maxIndex + 1 };
}

/**
 * Sessions still open at start-up with no activity in the resume window were cut short by a
 * reload or a closed app. Returns those sessions closed as `interrupted` at their last
 * recorded event. Recent ones stay open so the patient can continue.
 */
export function closeInterruptedSessions(log: ActivityLog, nowMs: number = Date.now(), windowMs = RESUME_WINDOW_MS): ActivitySession[] {
  return log.sessions
    .filter(s => s.end_reason === null)
    .map(s => ({ s, last: lastActivityMs(log, s) }))
    .filter(c => nowMs - c.last > windowMs)
    .map(({ s, last }) => ({ ...s, end_reason: 'interrupted' as const, ended_at: new Date(last).toISOString(), end_detail: 'app_closed_or_reloaded' }));
}
