import { ActivityLog, RecordedActivityType } from '../../domain/activityLog.js';
import { buildAnalytics } from '../../domain/analytics.js';
import { ACTIVITY_LABELS } from '../../domain/metricFormat.js';
import { localDayKey } from '../../domain/metrics.js';
import { canonicalJson, sha256Hex, uuidFrom } from './hash.js';
import { EvidenceRef, EvidenceSnapshot, FactKind, FactTopic, ReportFact, ReportOptions } from './types.js';

/**
 * Facts for a report, calculated by trusted application code from stored records and frozen
 * in a snapshot. Drafters (rules or a language model) may only reword and cite these facts.
 */

export const FORMULA_VERSION = 'metrics-v1+analytics-v1+facts-v1';

export interface SnapshotNote {
  id: string;
  observed_at: string | null;
  category: string;
  effect: 0 | 1 | 2 | null;
  note: string;
}

/** The parts of a stored daily plan the report uses. */
export interface SnapshotPlan {
  id: string;
  date: string;
  plan: {
    session: { length: 'standard' | 'short' | 'rest_suggested' };
    levels: { activityType: string; change: 'up' | 'down' | 'hold'; baselineBefore: number; baselineAfter: number; reasons: string[] }[];
  };
}

export interface SnapshotInput {
  reportId: string;
  patientId: string;
  timeZone: string;
  from: string;
  to: string;
  options: ReportOptions;
  log: ActivityLog;
  notes: SnapshotNote[];
  plans: SnapshotPlan[];
  now: string;
}

const DATE = /\b\d{4}-\d{2}-\d{2}\b/g;

/** Numbers a claim may contain: those in the fact's wording (dates are checked separately). */
export const numbersIn = (text: string): number[] =>
  (text.replace(DATE, ' ').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
export const datesIn = (text: string): string[] => text.match(DATE) ?? [];

const CATEGORY_TEXT: Record<string, string> = {
  sleep: 'sleep', fatigue: 'tiredness', mood: 'mood', discomfort_illness: 'discomfort or illness', event: 'a significant event',
  routine: 'a routine change', medication: 'medication', environment: 'the surroundings', family_visit: 'a family visit', general: 'a general note'
};
const EFFECT_TEXT = ['said not to affect activities', 'said to affect activities a little', 'said to affect activities a lot'];
const pct = (v: number) => Math.round(v * 100);
/** "1 session", "3 sessions". */
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const label = (t: string) => ACTIVITY_LABELS[t as RecordedActivityType] ?? t;

export function buildEvidenceSnapshot(input: SnapshotInput): EvidenceSnapshot {
  const { patientId, timeZone, from, to, options } = input;
  const facts: ReportFact[] = [];
  const add = (kind: FactKind, topic: FactTopic, text: string, evidence: EvidenceRef[], modelText = text) => {
    facts.push({
      id: `F${facts.length + 1}`, kind, topic, text, model_text: modelText,
      numbers: [...new Set([...numbersIn(text), ...numbersIn(modelText)])], evidence
    });
  };

  const wanted = (t: string) => options.activityTypes.length === 0 || options.activityTypes.includes(t);
  const sessions = input.log.sessions.filter(s => {
    if (s.patient_id !== patientId || !wanted(s.activity_type)) return false;
    const day = localDayKey(s.started_at, timeZone);
    return day >= from && day <= to;
  });
  const sessionIds = new Set(sessions.map(s => s.id));
  const log: ActivityLog = { sessions, attempts: input.log.attempts.filter(a => sessionIds.has(a.session_id)) };
  const a = buildAnalytics(log, { patientId, timeZone, from, to });
  const ref = (ids: Iterable<string>, type: EvidenceRef['type']) => [...new Set(ids)].sort().map(id => ({ type, id }));

  // ── Coverage ──
  if (a.summary.sessions.started === 0) {
    add('measured', 'coverage', `No activity sessions were recorded from ${from} to ${to}.`, []);
  } else {
    add('measured', 'coverage',
      `Activity sessions were recorded on ${a.coverage.daysWithSessions} of ${count(a.coverage.daysInRange, 'day')} from ${from} to ${to} (${count(a.summary.sessions.started, 'session')}).`,
      ref(sessionIds, 'session'));
    const c = a.summary.completionRate;
    add('calculated', 'coverage', c.status === 'calculated'
      ? `${c.numerator} of ${c.denominator} sessions that ended were completed (${pct(c.value!)}%).`
      : `Too few sessions ended (${c.denominator}; at least ${c.minimum} needed) to give a completion rate.`,
      ref(sessions.filter(s => s.end_reason && s.end_reason !== 'interrupted' && s.end_reason !== 'technical_error').map(s => s.id), 'session'));
    const { leftEarly, interrupted, technical } = a.sessionsByEnd;
    if (leftEarly + interrupted + technical > 0) {
      add('measured', 'technical',
        `Sessions left early: ${leftEarly}; cut short by the app closing or reloading: ${interrupted}; with a technical problem: ${technical}.`,
        ref(sessions.filter(s => ['abandoned', 'interrupted', 'technical_error'].includes(s.end_reason ?? '')).map(s => s.id), 'session'));
    }
  }

  // ── Per activity ──
  for (const act of a.byActivity) {
    const name = label(act.activityType);
    const m = act.summary;
    const actSessions = sessions.filter(s => s.activity_type === act.activityType);
    const actRefs = ref(actSessions.map(s => s.id), 'session');
    const attemptRefs = ref(log.attempts.filter(x => actSessions.some(s => s.id === x.session_id) && x.attempt_no === 1).map(x => x.id), 'attempt');
    if (!act.objectiveScoring) {
      add('measured', 'activity', `${name}: ${count(m.sessions.started, 'session')}; answers are open and not scored.`, actRefs);
      continue;
    }
    const acc = m.firstAttemptAccuracy;
    add('calculated', 'activity', acc.status === 'calculated'
      ? `${name}: ${acc.numerator} of ${acc.denominator} scored answers were right on the first try (${pct(acc.value!)}%) over ${count(m.sessions.started, 'session')}.`
      : `${name}: only ${count(acc.denominator, 'scored answer')} over ${count(m.sessions.started, 'session')} (at least ${acc.minimum} needed), so no accuracy is given.`,
      [...actRefs, ...attemptRefs]);
    if (m.assistanceRate.status === 'calculated' && m.assistanceRate.numerator > 0) {
      add('calculated', 'activity', `${name}: hints were used on ${m.assistanceRate.numerator} of ${m.assistanceRate.denominator} scored answers.`, attemptRefs);
    }
    if (m.medianResponseMs.status === 'calculated') {
      add('calculated', 'activity',
        `${name}: the median time to a right first answer was ${(m.medianResponseMs.value! / 1000).toFixed(1)} seconds (${m.medianResponseMs.denominator} answers).`,
        attemptRefs);
    }
    const { skipped, notUnderstood, caregiverAssisted } = m.items;
    if (skipped + notUnderstood + caregiverAssisted > 0) {
      add('measured', 'activity',
        `${name}: questions skipped: ${skipped}; not understood by speech recognition: ${notUnderstood}; answered with caregiver help: ${caregiverAssisted} (none of these count as wrong).`,
        attemptRefs);
    }

    // Changes over time, only within one comparable setting
    for (const c of act.changes) {
      const parts = [
        c.changed.includes('level') ? `level ${c.from.difficulty} to ${c.to.difficulty}` : null,
        c.changed.includes('language') ? `language ${c.from.language} to ${c.to.language}` : null,
        c.changed.includes('version') ? `activity version ${c.from.version} to ${c.to.version}` : null
      ].filter(Boolean);
      add('measured', 'change', `${name}: on ${c.day} the setting changed (${parts.join(', ')}); results before and after are not compared.`,
        ref(actSessions.filter(s => localDayKey(s.started_at, timeZone) === c.day).map(s => s.id), 'session'));
    }
    const bySegment = new Map<number, typeof act.trend>();
    for (const t of act.trend) if (t.firstAttemptAccuracy.status === 'calculated') bySegment.set(t.segment, [...(bySegment.get(t.segment) ?? []), t]);
    for (const points of bySegment.values()) {
      if (points.length < 2) continue;
      const [p1, p2] = [points[0], points[points.length - 1]];
      add('calculated', 'change',
        `${name} at level ${p1.setting.difficulty}: ${pct(p1.firstAttemptAccuracy.value!)}% right first time on ${p1.day} (${p1.firstAttemptAccuracy.denominator} scored answers) and ${pct(p2.firstAttemptAccuracy.value!)}% on ${p2.day} (${p2.firstAttemptAccuracy.denominator} scored answers).`,
        ref(actSessions.filter(s => [p1.day, p2.day].includes(localDayKey(s.started_at, timeZone)) && s.difficulty === p1.setting.difficulty).map(s => s.id), 'session'));
    }
  }

  // ── Speech recognition ──
  const voice = log.attempts.filter(x => x.input_mode === 'voice');
  const failed = voice.filter(x => x.outcome === 'recognition_failed');
  if (failed.length > 0) {
    add('measured', 'technical',
      `Speech recognition did not understand ${failed.length} of ${voice.length} spoken answers. This is a technical issue, not a measure of the patient.`,
      ref(failed.map(x => x.id), 'attempt'));
  }

  // ── Caregiver observations ──
  let undated = 0;
  let noteCount = 0;
  if (options.includeObservations) {
    const notes = input.notes
      .filter(n => {
        if (!n.observed_at) { undated++; return false; }
        const day = localDayKey(n.observed_at, timeZone);
        return day >= from && day <= to;
      })
      .sort((x, y) => x.observed_at!.localeCompare(y.observed_at!) || x.id.localeCompare(y.id));
    noteCount = notes.length;
    for (const n of notes) {
      const day = localDayKey(n.observed_at!, timeZone);
      const what = `On ${day} the caregiver noted ${CATEGORY_TEXT[n.category] ?? 'a note'}, ${n.effect === null ? 'without saying how it affected activities' : EFFECT_TEXT[n.effect]}`;
      // The note's own words are shown in the report but never sent to a language model.
      const words = n.note.trim().slice(0, 300);
      add('caregiver_context', 'observation', words ? `${what}: "${words}".` : `${what}.`, [{ type: 'observation', id: n.id }], `${what}.`);
    }
    if (notes.length === 0) add('caregiver_context', 'observation', `No caregiver notes were recorded from ${from} to ${to}.`, []);
    if (undated > 0) add('limitation', 'limitation', `Older caregiver notes without a recorded time, not included: ${undated}.`, []);
  }

  // ── Plan decisions ──
  const plans = input.plans.filter(p => p.date >= from && p.date <= to);
  const firstPerDay = new Map<string, SnapshotPlan>();
  for (const p of [...plans].sort((x, y) => x.date.localeCompare(y.date) || x.id.localeCompare(y.id))) if (!firstPerDay.has(p.date)) firstPerDay.set(p.date, p);
  for (const p of firstPerDay.values()) {
    for (const l of p.plan.levels) {
      if (l.change === 'hold' || !wanted(l.activityType)) continue;
      add('calculated', 'plan', `${label(l.activityType)}: the plan for ${p.date} moved from level ${l.baselineBefore} to ${l.baselineAfter}. ${l.reasons.join(' ')}`, [{ type: 'plan', id: p.id }]);
    }
  }
  const rest = [...firstPerDay.values()].filter(p => p.plan.session.length === 'rest_suggested');
  const short = [...firstPerDay.values()].filter(p => p.plan.session.length === 'short');
  if (rest.length + short.length > 0) {
    add('calculated', 'plan', `Because of caregiver notes, rest was suggested on ${count(rest.length, 'day')} and a shorter session on ${count(short.length, 'day')}.`,
      ref([...rest, ...short].map(p => p.id), 'plan'));
  }

  // ── Limitations (always) ──
  add('limitation', 'limitation',
    'These are descriptive results of SNEHA activities. They are not a diagnosis or a clinical test, and the activities have not been clinically validated.', []);
  add('limitation', 'limitation', 'Accuracy is compared only within the same activity, level, language and activity version.', []);
  if (a.coverage.daysWithSessions > 0 && a.coverage.daysWithSessions < 7) {
    add('limitation', 'limitation', `Activity was recorded on only ${count(a.coverage.daysWithSessions, 'day')}, so these results describe a short period.`, []);
  }

  const counted = { sessions: sessions.length, attempts: log.attempts.length, observations: noteCount, plans: firstPerDay.size };
  const content = { patient_id: patientId, period: { from, to }, time_zone: timeZone, formula_version: FORMULA_VERSION, options, facts };
  return {
    id: uuidFrom(`snapshot:${input.reportId}`),
    ...content,
    counts: counted,
    created_at: input.now,
    content_hash: sha256Hex(canonicalJson(content))
  };
}
