import { ActivityLog, RecordedActivityType } from './activityLog.js';
import { ACTIVITY_LIBRARY } from './activityLibrary.js';
import { buildAnalytics, SettingChange } from './analytics.js';
import { computeMetrics, localDayKey, MetricsSummary, MetricValue } from './metrics.js';

/**
 * Day-by-day progress (docs/ANALYTICS.md, "Day-by-day progress").
 * Day 1 is the patient's first practice day, in the patient's time zone; Day N is N−1 calendar days
 * later, so days without practice are listed as gaps. Every number comes from computeMetrics, so
 * the outcome rules are the same as everywhere else: conversation answers are not scored, and
 * not understood, skipped and no answer are never counted as wrong. Rates need 5 answers.
 */

export const DAYS_PER_WEEK = 7;

export interface DayActivity {
  activityType: RecordedActivityType;
  /** false for open-answer activities (the conversation): no right-first-time value. */
  objectiveScoring: boolean;
  levels: number[];
  languages: string[];
  summary: MetricsSummary;
}

export interface DayRow {
  dayNo: number;
  date: string;
  practised: boolean;
  summary: MetricsSummary;
  /** Wall-clock minutes of sessions that ended normally or were left early (breaks included). */
  minutesPractised: number;
  activities: DayActivity[];
  /** Level, language or version of a scored activity differs from its previous practice day. */
  settingChanges: SettingChange[];
}

export interface DayProgress {
  startDay: string;
  today: string;
  days: DayRow[];
  /** days split into weeks of 7 (Week 1 = Day 1–7). */
  weeks: DayRow[][];
  overall: MetricsSummary;
  overallMinutes: number;
}

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Whole calendar days from `from` to `to` (both YYYY-MM-DD). */
export function dayDiff(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function buildDayProgress(log: ActivityLog, q: { patientId: string; timeZone: string; today: string }): DayProgress | null {
  const seen = new Set<string>();
  const sessions = log.sessions.filter(s => {
    if (s.patient_id !== q.patientId || seen.has(s.id) || s.end_reason === 'technical_error') return false;
    seen.add(s.id);
    return true;
  });
  if (sessions.length === 0) return null;
  const dayOf = (iso: string) => localDayKey(iso, q.timeZone);
  const startDay = sessions.map(s => dayOf(s.started_at)).sort()[0];
  const today = q.today < startDay ? startDay : q.today;
  const base = { patientId: q.patientId, timeZone: q.timeZone };

  // Setting changes come from the same rule the analytics trend uses
  const changes = buildAnalytics(log, { ...base, from: startDay, to: today }).byActivity
    .filter(a => a.objectiveScoring)
    .flatMap(a => a.changes);

  const minutesOf = (list: typeof sessions) => Math.round(list
    .filter(s => s.ended_at && (s.end_reason === 'completed' || s.end_reason === 'abandoned' || s.end_reason === 'timeout'))
    .reduce((ms, s) => ms + Math.max(0, Date.parse(s.ended_at as string) - Date.parse(s.started_at)), 0) / 60_000);

  const days: DayRow[] = [];
  for (let n = 0, date = startDay; date <= today; n++, date = addDays(startDay, n)) {
    const onDay = sessions.filter(s => dayOf(s.started_at) === date);
    const types = [...new Set(onDay.map(s => s.activity_type))];
    days.push({
      dayNo: n + 1,
      date,
      practised: onDay.length > 0,
      summary: computeMetrics(log, { ...base, from: date, to: date }),
      minutesPractised: minutesOf(onDay),
      activities: types.map(activityType => {
        const ofType = onDay.filter(s => s.activity_type === activityType);
        return {
          activityType,
          objectiveScoring: ACTIVITY_LIBRARY[activityType].scoring === 'objective',
          levels: [...new Set(ofType.map(s => s.difficulty))].sort((a, b) => a - b),
          languages: [...new Set(ofType.map(s => s.language))],
          summary: computeMetrics(log, { ...base, from: date, to: date, activityType })
        };
      }),
      settingChanges: changes.filter(c => c.day === date)
    });
  }

  const weeks: DayRow[][] = [];
  for (let i = 0; i < days.length; i += DAYS_PER_WEEK) weeks.push(days.slice(i, i + DAYS_PER_WEEK));

  return {
    startDay, today, days, weeks,
    overall: computeMetrics(log, { ...base, from: startDay, to: today }),
    overallMinutes: minutesOf(sessions.filter(s => dayOf(s.started_at) <= today))
  };
}

/** Totals for a set of days (a week), computed from the records, not by adding percentages. */
export function summarizeDays(log: ActivityLog, q: { patientId: string; timeZone: string }, days: DayRow[]): MetricsSummary | null {
  if (days.length === 0) return null;
  return computeMetrics(log, { ...q, from: days[0].date, to: days[days.length - 1].date });
}

/** "3 of 4" always; the percentage only when the rate is calculated (5+ answers). */
export function countAndRate(m: MetricValue): { counts: string; percent: number | null } {
  return {
    counts: m.denominator === 0 ? '—' : `${m.numerator} of ${m.denominator}`,
    percent: m.status === 'calculated' && m.value !== null ? Math.round(m.value * 100) : null
  };
}
