import { z } from 'zod';
import { ActivityLog } from '../../domain/activityLog.js';
import { daysBetween } from '../../domain/analytics.js';
import { computeMetrics, localDayKey } from '../../domain/metrics.js';
import { EvidenceSnapshot, ReportFact } from './types.js';

/**
 * The caregiver's quick check of a report (docs/REPORT_WORKFLOW.md): one question about the numbers,
 * a few tickboxes and optional comments. Tickboxes become fixed, coded sentences, the only part of
 * this input a language model may see. The caregiver's own words are quoted in the report as written
 * and never sent to a model.
 */

export const TICKS = ['unwell', 'poor_sleep', 'medicine_change', 'routine_change', 'low_mood', 'more_help'] as const;
export type Tick = (typeof TICKS)[number];

export const TICK_LABELS: Record<Tick, string> = {
  unwell: 'Unwell',
  poor_sleep: 'Poor sleep',
  medicine_change: 'Medicines changed',
  routine_change: 'Big change in routine (travel, visitors, festival)',
  low_mood: 'Low mood or upset more often',
  more_help: 'Needed more help than usual with daily tasks'
};

/** The sentence each tickbox adds to the report (checked wording, no names or numbers). */
export const TICK_SENTENCES: Record<Tick, string> = {
  unwell: 'The caregiver reported that the patient was unwell during this period.',
  poor_sleep: 'The caregiver reported poor sleep during this period.',
  medicine_change: "The caregiver reported that the patient's medicines changed during this period.",
  routine_change: 'The caregiver reported a big change in routine during this period, such as travel, visitors or a festival.',
  low_mood: 'The caregiver reported low mood or the patient being upset more often during this period.',
  more_help: 'The caregiver reported that the patient needed more help than usual with daily tasks during this period.'
};

export const CaregiverInputSchema = z.object({
  numbers: z.enum(['match', 'wrong']),
  numbers_note: z.string().trim().max(1000).nullable(),
  ticks: z.array(z.enum(TICKS)).max(TICKS.length),
  comments: z.string().trim().max(2000).nullable(),
  given_by: z.string().min(1).max(200),
  given_at: z.string().datetime()
}).strict().refine(i => i.numbers === 'match' || Boolean(i.numbers_note), {
  message: 'Please say what looks wrong.', path: ['numbers_note']
});
export type CaregiverInput = z.infer<typeof CaregiverInputSchema>;

/**
 * Tickboxes as caregiver-context facts, numbered after the snapshot's facts (F12, F13 … — the server's
 * draft route accepts F ids only). No evidence records: they are the caregiver's report.
 */
export function caregiverFacts(input: CaregiverInput, firstNumber: number): ReportFact[] {
  return TICKS.filter(t => input.ticks.includes(t)).map((t, i) => ({
    id: `F${firstNumber + i}`, kind: 'caregiver_context', topic: 'observation', text: TICK_SENTENCES[t], model_text: TICK_SENTENCES[t], numbers: [], evidence: []
  }));
}

/** The snapshot plus the tickbox facts, for drafting and checking the final version. The stored snapshot is not changed. */
export const withCaregiverFacts = (snapshot: EvidenceSnapshot, input: CaregiverInput): EvidenceSnapshot =>
  ({ ...snapshot, facts: [...snapshot.facts, ...caregiverFacts(input, snapshot.facts.length + 1)] });

// ── Key figures for the summary page and the PDF ──

export interface FigureRate { numerator: number; denominator: number; percent: number | null }

export interface ReportFigures {
  period: { from: string; to: string };
  daysInPeriod: number;
  daysPractised: number;
  minutes: number;
  sessions: { started: number; completed: number };
  questions: { presented: number; answered: number; noAnswer: number };
  rightFirstTime: FigureRate;
  hints: FigureRate;
  medianResponseSeconds: number | null;
  daily: { date: string; sessions: number; answered: number; presented: number; rightFirstTime: FigureRate }[];
}

const asRate = (m: { numerator: number; denominator: number; value: number | null; status: string }): FigureRate =>
  ({ numerator: m.numerator, denominator: m.denominator, percent: m.status === 'calculated' && m.value !== null ? Math.round(m.value * 100) : null });

/** Key figures over the report's period and activities, with the same formulas as the analytics. */
export function buildReportFigures(log: ActivityLog, snapshot: Pick<EvidenceSnapshot, 'patient_id' | 'period' | 'time_zone' | 'options'>): ReportFigures {
  const wanted = (t: string) => snapshot.options.activityTypes.length === 0 || snapshot.options.activityTypes.includes(t);
  const sessions = log.sessions.filter(s => s.patient_id === snapshot.patient_id && wanted(s.activity_type));
  const ids = new Set(sessions.map(s => s.id));
  const scoped: ActivityLog = { sessions, attempts: log.attempts.filter(a => ids.has(a.session_id)) };
  const q = { patientId: snapshot.patient_id, timeZone: snapshot.time_zone };
  const { from, to } = snapshot.period;
  const all = computeMetrics(scoped, { ...q, from, to });
  const days = daysBetween(from, to);
  const inPeriod = sessions.filter(s => { const d = localDayKey(s.started_at, q.timeZone); return d >= from && d <= to; });
  const minutes = Math.round(inPeriod
    .filter(s => s.ended_at && (s.end_reason === 'completed' || s.end_reason === 'abandoned' || s.end_reason === 'timeout'))
    .reduce((ms, s) => ms + Math.max(0, Date.parse(s.ended_at as string) - Date.parse(s.started_at)), 0) / 60_000);
  const daily = days
    .map(date => ({ date, m: computeMetrics(scoped, { ...q, from: date, to: date }) }))
    .filter(d => d.m.sessions.started > 0)
    .map(({ date, m }) => ({
      date, sessions: m.sessions.started, answered: m.items.responded, presented: m.items.presented, rightFirstTime: asRate(m.firstAttemptAccuracy)
    }));
  return {
    period: { from, to },
    daysInPeriod: days.length,
    daysPractised: daily.length,
    minutes,
    sessions: { started: all.sessions.started, completed: all.sessions.completed },
    questions: {
      presented: all.items.presented, answered: all.items.responded,
      noAnswer: all.items.skipped + all.items.notUnderstood + all.items.timedOut + all.items.abandoned
    },
    rightFirstTime: asRate(all.firstAttemptAccuracy),
    hints: asRate(all.assistanceRate),
    medianResponseSeconds: all.medianResponseMs.status === 'calculated' && all.medianResponseMs.value !== null
      ? Math.round(all.medianResponseMs.value / 100) / 10 : null,
    daily
  };
}
