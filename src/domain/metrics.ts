import { ActivityAttempt, ActivityLog, ActivitySession, RecordedActivityType } from './activityLog.js';

/**
 * Descriptive activity metrics (see docs/REPORT_CALCULATIONS.md).
 *
 * These are counts and proportions of recorded activity. They are NOT a clinical
 * score, a diagnosis, or a measure of cognitive decline. No value is ever
 * substituted when data is missing: such metrics return `value: null` with a status.
 */

export const METRIC_RULES = {
  /** Minimum items in a denominator before an item-level rate or median is shown. */
  MIN_ITEMS_FOR_RATE: 5,
  /** Minimum closed sessions before a completion rate is shown. */
  MIN_SESSIONS_FOR_RATE: 3,
  /** Responses faster than this are treated as accidental taps. */
  MIN_PLAUSIBLE_RESPONSE_MS: 200,
  /** Response times above this are kept for accuracy but excluded from the median. */
  MAX_RESPONSE_MS_FOR_MEDIAN: 120_000,
  /** Voice answers below this recognition confidence are excluded from accuracy. */
  MIN_ASR_CONFIDENCE: 0.5,
  BASELINE_WINDOW_DAYS: 14,
  MIN_BASELINE_SESSIONS: 3,
  MIN_BASELINE_ITEMS: 15
} as const;

/** Fallback for profiles created before the patient time zone was recorded. */
export const DEFAULT_PATIENT_TIME_ZONE = 'Asia/Kolkata';

export type MetricStatus ='calculated' | 'insufficient_data' | 'no_data';

export interface MetricValue {
  value: number | null;
  numerator: number;
  denominator: number;
  minimum: number;
  status: MetricStatus;
}

export interface MetricsQuery {
  patientId: string;
  timeZone: string;
  /** Inclusive local dates (YYYY-MM-DD) in `timeZone`. */
  from?: string;
  to?: string;
  activityType?: RecordedActivityType;
  difficulty?: number;
  /** Only sessions in this language. */
  language?: string;
  /** Only sessions of this activity definition version (missing version counts as 1). */
  activityVersion?: number;
  /** Leave out sessions cut short by a reload or closed app. */
  excludeInterrupted?: boolean;
}

export interface MetricsSummary {
  sessions: {
    started: number;
    completed: number;
    /** Still open, or interrupted by closing/reloading the app; excluded from the completion denominator. */
    open: number;
    /** end_reason = technical_error; excluded from every rate. */
    excludedTechnical: number;
    /** Distinct local days with at least one usable session. */
    activeDays: number;
  };
  items: {
    presented: number;
    responded: number;
    skipped: number;
    timedOut: number;
    /** Speech recognition could not understand and no answer followed; never counted as wrong. */
    notUnderstood: number;
    /** On screen when the patient left without answering. */
    abandoned: number;
    /** Answered, but the question has no single right answer. */
    unscorable: number;
    /** First answer given with caregiver help; excluded from accuracy. */
    caregiverAssisted: number;
    eligibleForAccuracy: number;
    excludedImplausible: number;
    excludedLowConfidence: number;
    excludedOutlierTimes: number;
  };
  completionRate: MetricValue;
  responseRate: MetricValue;
  firstAttemptAccuracy: MetricValue;
  eventualAccuracy: MetricValue;
  assistanceRate: MetricValue;
  /** value in ms; denominator = number of response times used. */
  medianResponseMs: MetricValue;
}

const dayFormatters = new Map<string, Intl.DateTimeFormat>();

/** Calendar date (YYYY-MM-DD) of an ISO timestamp in the given IANA time zone. */
export function localDayKey(iso: string, timeZone: string): string {
  let fmt = dayFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
    dayFormatters.set(timeZone, fmt);
  }
  return fmt.format(new Date(iso));
}

function addDays(dayKey: string, days: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function rate(numerator: number, denominator: number, minimum: number): MetricValue {
  if (denominator === 0) return { value: null, numerator, denominator, minimum, status: 'no_data' };
  if (denominator < minimum) return { value: null, numerator, denominator, minimum, status: 'insufficient_data' };
  return { value: numerator / denominator, numerator, denominator, minimum, status: 'calculated' };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The patient gave an answer (scorable or not). */
function isResponse(a: ActivityAttempt): boolean {
  return a.outcome === 'correct' || a.outcome === 'incorrect' || a.outcome === 'unscorable';
}

function isScorable(a: ActivityAttempt): boolean {
  return a.outcome === 'correct' || a.outcome === 'incorrect';
}

function isImplausible(a: ActivityAttempt): boolean {
  return a.response_ms !== null && a.response_ms < METRIC_RULES.MIN_PLAUSIBLE_RESPONSE_MS;
}

function isLowConfidence(a: ActivityAttempt): boolean {
  return a.input_mode === 'voice' && a.asr_confidence !== null && a.asr_confidence < METRIC_RULES.MIN_ASR_CONFIDENCE;
}

function selectSessions(log: ActivityLog, q: MetricsQuery): ActivitySession[] {
  const seen = new Set<string>();
  return log.sessions.filter(s => {
    // A record saved twice (e.g. a retried sync) counts once.
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    if (s.patient_id !== q.patientId) return false;
    if (q.activityType && s.activity_type !== q.activityType) return false;
    if (q.language && s.language !== q.language) return false;
    if (q.activityVersion !== undefined && (s.activity_version ?? 1) !== q.activityVersion) return false;
    if (q.excludeInterrupted && s.end_reason === 'interrupted') return false;
    if (q.from || q.to) {
      const day = localDayKey(s.started_at, q.timeZone);
      if (q.from && day < q.from) return false;
      if (q.to && day > q.to) return false;
    }
    return true;
  });
}

/**
 * Sessions and their items (attempts grouped by item, sorted by attempt_no) matching the query.
 * Difficulty is a property of each item (its first attempt), because the level can change
 * within a session; with a difficulty filter, only sessions containing such items are kept.
 */
function selectItems(log: ActivityLog, q: MetricsQuery) {
  let sessions = selectSessions(log, q);
  const ids = new Set(sessions.map(s => s.id));
  const grouped = new Map<string, ActivityAttempt[]>();
  const seen = new Set<string>();
  for (const a of log.attempts) {
    if (!ids.has(a.session_id) || seen.has(a.id)) continue;
    seen.add(a.id);
    const key = `${a.session_id}#${a.item_index}`;
    const list = grouped.get(key);
    if (list) list.push(a);
    else grouped.set(key, [a]);
  }
  const items: ActivityAttempt[][] = [];
  for (const attempts of grouped.values()) {
    attempts.sort((a, b) => a.attempt_no - b.attempt_no);
    if (q.difficulty === undefined || attempts[0].difficulty === q.difficulty) items.push(attempts);
  }
  if (q.difficulty !== undefined) {
    const withItems = new Set(items.map(i => i[0].session_id));
    sessions = sessions.filter(s => withItems.has(s.id));
  }
  return { sessions, items };
}

export function computeMetrics(log: ActivityLog, q: MetricsQuery): MetricsSummary {
  return computeMetricsDetail(log, q).summary;
}

/** Metrics plus the inputs behind them that charts need: the response times used for the median. */
export function computeMetricsDetail(log: ActivityLog, q: MetricsQuery): { summary: MetricsSummary; responseTimesMs: number[] } {
  const selected = selectItems(log, q);
  const sessions = selected.sessions;
  const technical = sessions.filter(s => s.end_reason === 'technical_error');
  const usable = sessions.filter(s => s.end_reason !== 'technical_error');
  const closed = usable.filter(s => s.end_reason !== null && s.end_reason !== 'interrupted');
  const completed = closed.filter(s => s.end_reason === 'completed');

  const usableIds = new Set(usable.map(s => s.id));
  const items = selected.items.filter(i => usableIds.has(i[0].session_id));

  let responded = 0, skipped = 0, timedOut = 0, notUnderstood = 0, abandoned = 0, unscorable = 0, caregiverAssisted = 0;
  let eligible = 0, firstCorrect = 0, eventualCorrect = 0, assisted = 0;
  let implausible = 0, lowConfidence = 0, outlierTimes = 0;
  const responseTimes: number[] = [];

  for (const attempts of items) {
    const responses = attempts.filter(isResponse);

    if (responses.length === 0) {
      if (attempts.some(a => a.outcome === 'skipped')) skipped++;
      else if (attempts.some(a => a.outcome === 'recognition_failed')) notUnderstood++;
      else if (attempts.some(a => a.outcome === 'timeout')) timedOut++;
      else abandoned++;
      continue;
    }
    responded++;

    const first = attempts[0];
    if (first.outcome === 'unscorable') { unscorable++; continue; }
    if (!isScorable(first)) continue; // first try skipped, timed out or not understood: not eligible
    if (first.caregiver_assisted) { caregiverAssisted++; continue; }
    if (isImplausible(first)) { implausible++; continue; }
    if (isLowConfidence(first)) { lowConfidence++; continue; }

    eligible++;
    if (attempts.some(a => a.hints_used > 0)) assisted++;
    if (responses.some(a => a.outcome === 'correct')) eventualCorrect++;
    if (first.outcome === 'correct') {
      firstCorrect++;
      if (first.response_ms !== null) {
        if (first.response_ms > METRIC_RULES.MAX_RESPONSE_MS_FOR_MEDIAN) outlierTimes++;
        else responseTimes.push(first.response_ms);
      }
    }
  }

  const presented = items.length;
  const { MIN_ITEMS_FOR_RATE: minItems, MIN_SESSIONS_FOR_RATE: minSessions } = METRIC_RULES;

  const medianResponseMs: MetricValue = responseTimes.length === 0
    ? { value: null, numerator: 0, denominator: 0, minimum: minItems, status: 'no_data' }
    : responseTimes.length < minItems
      ? { value: null, numerator: 0, denominator: responseTimes.length, minimum: minItems, status: 'insufficient_data' }
      : { value: median(responseTimes), numerator: 0, denominator: responseTimes.length, minimum: minItems, status: 'calculated' };

  const summary: MetricsSummary = {
    sessions: {
      started: sessions.length,
      completed: completed.length,
      open: usable.length - closed.length,
      excludedTechnical: technical.length,
      activeDays: new Set(usable.map(s => localDayKey(s.started_at, q.timeZone))).size
    },
    items: {
      presented,
      responded,
      skipped,
      timedOut,
      notUnderstood,
      abandoned,
      unscorable,
      caregiverAssisted,
      eligibleForAccuracy: eligible,
      excludedImplausible: implausible,
      excludedLowConfidence: lowConfidence,
      excludedOutlierTimes: outlierTimes
    },
    completionRate: rate(completed.length, closed.length, minSessions),
    responseRate: rate(responded, presented, minItems),
    firstAttemptAccuracy: rate(firstCorrect, eligible, minItems),
    eventualAccuracy: rate(eventualCorrect, eligible, minItems),
    assistanceRate: rate(assisted, eligible, minItems),
    medianResponseMs
  };
  return { summary, responseTimesMs: responseTimes };
}

export function summarizeByActivity(
  log: ActivityLog,
  q: Omit<MetricsQuery, 'activityType'>
): { activityType: RecordedActivityType; summary: MetricsSummary }[] {
  const types = new Set(selectItems(log, q).sessions.map(s => s.activity_type));
  return [...types].map(activityType => ({ activityType, summary: computeMetrics(log, { ...q, activityType }) }));
}

export interface BaselineComparison {
  status: MetricStatus;
  reason: string | null;
  baselineWindow: { from: string; to: string } | null;
  currentWindow: { from: string; to: string };
  baseline: MetricValue;
  current: MetricValue;
  /** (current - baseline) × 100. Descriptive change only, not a clinical finding. */
  deltaPercentagePoints: number | null;
}

/**
 * Compares first-attempt accuracy in the first 14 days with data against the
 * 14 days ending `asOf`, for one activity at one difficulty.
 */
export function compareFirstAttemptAccuracyToBaseline(
  log: ActivityLog,
  opts: { patientId: string; activityType: RecordedActivityType; difficulty: number; timeZone: string; asOf: string }
): BaselineComparison {
  const { BASELINE_WINDOW_DAYS: days, MIN_BASELINE_SESSIONS: minSessions, MIN_BASELINE_ITEMS: minItems } = METRIC_RULES;
  const base = { patientId: opts.patientId, activityType: opts.activityType, difficulty: opts.difficulty, timeZone: opts.timeZone };
  const currentWindow = { from: addDays(opts.asOf, -(days - 1)), to: opts.asOf };
  const empty: MetricValue = { value: null, numerator: 0, denominator: 0, minimum: minItems, status: 'no_data' };

  const all = selectItems(log, { ...base, to: opts.asOf }).sessions;
  if (all.length === 0) {
    return { status: 'no_data', reason: 'No sessions recorded for this activity and difficulty.', baselineWindow: null, currentWindow, baseline: empty, current: empty, deltaPercentagePoints: null };
  }

  const firstDay = all.map(s => localDayKey(s.started_at, opts.timeZone)).sort()[0];
  const baselineWindow = { from: firstDay, to: addDays(firstDay, days - 1) };
  const baselineSummary = computeMetrics(log, { ...base, ...baselineWindow });
  const currentSummary = computeMetrics(log, { ...base, ...currentWindow });
  const forWindow = (m: MetricsSummary) => rate(m.firstAttemptAccuracy.numerator, m.firstAttemptAccuracy.denominator, minItems);
  const baseline = forWindow(baselineSummary);
  const current = forWindow(currentSummary);

  const insufficient = (reason: string): BaselineComparison =>
    ({ status: 'insufficient_data', reason, baselineWindow, currentWindow, baseline, current, deltaPercentagePoints: null });

  if (currentWindow.from <= baselineWindow.to) {
    return insufficient(`Baseline and current windows overlap; at least ${2 * days} days of history are needed.`);
  }
  for (const [label, summary] of [['Baseline', baselineSummary], ['Current', currentSummary]] as const) {
    const closedSessions = summary.sessions.started - summary.sessions.excludedTechnical;
    if (closedSessions < minSessions || summary.firstAttemptAccuracy.denominator < minItems) {
      return insufficient(
        `${label} window has ${closedSessions} sessions and ${summary.firstAttemptAccuracy.denominator} eligible items; ` +
        `at least ${minSessions} sessions and ${minItems} items are needed.`
      );
    }
  }

  return {
    status: 'calculated',
    reason: null,
    baselineWindow,
    currentWindow,
    baseline,
    current,
    deltaPercentagePoints: ((current.value as number) - (baseline.value as number)) * 100
  };
}
