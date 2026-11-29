import { ActivityLog, ActivitySession, RecordedActivityType } from './activityLog.js';
import { ACTIVITY_LIBRARY } from './activityLibrary.js';
import { computeMetrics, computeMetricsDetail, localDayKey, METRIC_RULES, MetricsSummary, MetricValue } from './metrics.js';

/**
 * Longitudinal analytics for the caregiver dashboard. Every number comes from recorded
 * sessions and attempts through the same rules as reports (metrics.ts); see
 * metricDictionary.ts for the formula behind each one.
 * - Missing values stay missing (null), never 0. Every rate carries its denominator.
 * - Accuracy is shown only for activities with objective, versioned scoring.
 * - Trends are split wherever level, language or activity version changes, because
 *   results across such a change are not comparable.
 * There is no combined "cognitive score", benchmark, stage or decline alert.
 */

export interface AnalyticsQuery {
  patientId: string;
  timeZone: string;
  from: string; // inclusive patient-local YYYY-MM-DD
  to: string;
  activityType?: RecordedActivityType;
}

/** Response-time bands for the distribution (first answers that were right, as used for the median). */
export const RESPONSE_TIME_BANDS = [
  { label: 'under 2 s', fromMs: 0, toMs: 2_000 },
  { label: '2–5 s', fromMs: 2_000, toMs: 5_000 },
  { label: '5–10 s', fromMs: 5_000, toMs: 10_000 },
  { label: '10–20 s', fromMs: 10_000, toMs: 20_000 },
  { label: '20 s – 2 min', fromMs: 20_000, toMs: METRIC_RULES.MAX_RESPONSE_MS_FOR_MEDIAN + 1 }
] as const;

export interface DailyPoint {
  day: string;
  sessions: number;
  completed: number;
  interrupted: number;
  leftEarly: number;
  presented: number;
  skipped: number;
  eligibleForAccuracy: number;
}

/** One comparable setting of an activity: results inside a segment can be compared. */
export interface Setting {
  difficulty: number;
  language: string;
  version: number;
}

export interface TrendPoint {
  day: string;
  setting: Setting;
  /** Increments whenever the setting changes; a chart must not join points across segments. */
  segment: number;
  firstAttemptAccuracy: MetricValue;
}

export interface SettingChange {
  day: string;
  activityType: RecordedActivityType;
  changed: ('level' | 'language' | 'version')[];
  from: Setting;
  to: Setting;
}

export interface ActivityAnalytics {
  activityType: RecordedActivityType;
  /** false for activities without a single right answer: accuracy is not shown for them. */
  objectiveScoring: boolean;
  summary: MetricsSummary;
  trend: TrendPoint[];
  changes: SettingChange[];
}

export interface Analytics {
  query: AnalyticsQuery;
  days: string[];
  coverage: { daysInRange: number; daysWithSessions: number };
  summary: MetricsSummary;
  sessionsByEnd: { completed: number; leftEarly: number; timedOut: number; interrupted: number; technical: number; open: number };
  /** Wall-clock length of completed sessions (start to end, breaks included). */
  sessionDurationMs: MetricValue;
  responseTimes: { used: number; bands: { label: string; count: number }[] };
  daily: DailyPoint[];
  byActivity: ActivityAnalytics[];
}

export function daysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  const [y, m, d] = from.split('-').map(Number);
  for (let t = Date.UTC(y, m - 1, d); ; t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    if (day > to) break;
    out.push(day);
    if (out.length > 366) break; // ranges are capped at a year
  }
  return out;
}

const settingOf = (s: ActivitySession): Setting => ({ difficulty: s.difficulty, language: s.language, version: s.activity_version ?? 1 });
const settingKey = (s: Setting) => `${s.difficulty}|${s.language}|${s.version}`;

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Sessions in the query, once each (duplicates by id are ignored, as in metrics.ts). */
function selectedSessions(log: ActivityLog, q: AnalyticsQuery): ActivitySession[] {
  const seen = new Set<string>();
  return log.sessions.filter(s => {
    if (seen.has(s.id) || s.patient_id !== q.patientId) return false;
    seen.add(s.id);
    if (q.activityType && s.activity_type !== q.activityType) return false;
    const day = localDayKey(s.started_at, q.timeZone);
    return day >= q.from && day <= q.to;
  });
}

function activityAnalytics(log: ActivityLog, q: AnalyticsQuery, type: RecordedActivityType, sessions: ActivitySession[]): ActivityAnalytics {
  const base = { patientId: q.patientId, timeZone: q.timeZone, activityType: type };
  const objectiveScoring = ACTIVITY_LIBRARY[type].scoring === 'objective';

  // One point per (day, setting), in day order; a new segment starts when the setting changes.
  const ofType = sessions.filter(s => s.activity_type === type).sort((a, b) => a.started_at.localeCompare(b.started_at) || a.id.localeCompare(b.id));
  const pairs = new Map<string, { day: string; setting: Setting }>();
  for (const s of ofType) {
    const day = localDayKey(s.started_at, q.timeZone);
    const setting = settingOf(s);
    pairs.set(`${day}#${settingKey(setting)}`, { day, setting });
  }
  const trend: TrendPoint[] = [];
  const changes: SettingChange[] = [];
  let segment = 0;
  let previous: Setting | null = null;
  for (const { day, setting } of pairs.values()) {
    if (previous && settingKey(previous) !== settingKey(setting)) {
      segment++;
      const changed: SettingChange['changed'] = [];
      if (previous.difficulty !== setting.difficulty) changed.push('level');
      if (previous.language !== setting.language) changed.push('language');
      if (previous.version !== setting.version) changed.push('version');
      changes.push({ day, activityType: type, changed, from: previous, to: setting });
    }
    previous = setting;
    if (!objectiveScoring) continue;
    const m = computeMetrics(log, {
      ...base, from: day, to: day, difficulty: setting.difficulty, language: setting.language, activityVersion: setting.version
    });
    trend.push({ day, setting, segment, firstAttemptAccuracy: m.firstAttemptAccuracy });
  }

  const summary = computeMetrics(log, { ...base, from: q.from, to: q.to });
  return { activityType: type, objectiveScoring, summary, trend, changes };
}

export function buildAnalytics(log: ActivityLog, q: AnalyticsQuery): Analytics {
  const days = daysBetween(q.from, q.to);
  const sessions = selectedSessions(log, q);
  const { summary, responseTimesMs } = computeMetricsDetail(log, { patientId: q.patientId, timeZone: q.timeZone, from: q.from, to: q.to, activityType: q.activityType });

  const byDay = new Map<string, ActivitySession[]>();
  for (const s of sessions) {
    const day = localDayKey(s.started_at, q.timeZone);
    byDay.set(day, [...(byDay.get(day) ?? []), s]);
  }

  const daily: DailyPoint[] = days.map(day => {
    const list = byDay.get(day) ?? [];
    const m = list.length
      ? computeMetrics(log, { patientId: q.patientId, timeZone: q.timeZone, from: day, to: day, activityType: q.activityType })
      : null;
    return {
      day,
      sessions: list.length,
      completed: list.filter(s => s.end_reason === 'completed').length,
      interrupted: list.filter(s => s.end_reason === 'interrupted').length,
      leftEarly: list.filter(s => s.end_reason === 'abandoned').length,
      presented: m?.items.presented ?? 0,
      skipped: m?.items.skipped ?? 0,
      eligibleForAccuracy: m?.items.eligibleForAccuracy ?? 0
    };
  });

  const count = (r: ActivitySession['end_reason']) => sessions.filter(s => s.end_reason === r).length;
  const durations = sessions
    .filter(s => s.end_reason === 'completed' && s.ended_at)
    .map(s => Date.parse(s.ended_at!) - Date.parse(s.started_at))
    .filter(ms => ms >= 0);
  const minSessions = METRIC_RULES.MIN_SESSIONS_FOR_RATE;
  const sessionDurationMs: MetricValue = durations.length === 0
    ? { value: null, numerator: 0, denominator: 0, minimum: minSessions, status: 'no_data' }
    : durations.length < minSessions
      ? { value: null, numerator: 0, denominator: durations.length, minimum: minSessions, status: 'insufficient_data' }
      : { value: medianOf(durations), numerator: 0, denominator: durations.length, minimum: minSessions, status: 'calculated' };

  const types = [...new Set(sessions.map(s => s.activity_type))].sort();

  return {
    query: q,
    days,
    coverage: { daysInRange: days.length, daysWithSessions: byDay.size },
    summary,
    sessionsByEnd: {
      completed: count('completed'), leftEarly: count('abandoned'), timedOut: count('timeout'),
      interrupted: count('interrupted'), technical: count('technical_error'), open: count(null)
    },
    sessionDurationMs,
    responseTimes: {
      used: responseTimesMs.length,
      bands: RESPONSE_TIME_BANDS.map(b => ({ label: b.label, count: responseTimesMs.filter(ms => ms >= b.fromMs && ms < b.toMs).length }))
    },
    daily,
    byActivity: types.map(t => activityAnalytics(log, q, t, sessions))
  };
}
