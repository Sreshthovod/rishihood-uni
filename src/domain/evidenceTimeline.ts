import { ActivityLog, ActivitySession } from './activityLog';
import { ACTIVITY_LIBRARY } from './activityLibrary';
import { computeMetrics, localDayKey } from './metrics';
import { ACTIVITY_LABELS } from './metricFormat';
import { ContextNote } from './adaptation';
import { StoredPlan } from './difficultyState';

/**
 * One chronological list of what happened and why: measured activity sessions, caregiver
 * notes and plan decisions. Each entry names its source, so a reader never mistakes a
 * calculation or a caregiver's report for a measurement (or the other way round).
 */

export type EvidenceSource = 'measured' | 'caregiver_reported' | 'calculated' | 'transcribed';
export type TimelineKind = 'session' | 'observation' | 'plan' | 'conversation';

/** A line of a patient voice conversation (services/voice/types.ts ConversationTurn). */
export interface TimelineTurn {
  id: string;
  patient_id: string;
  question_id: string;
  turn_no: number;
  speaker: 'sneha' | 'patient';
  text: string;
  source: string;
  mood: string | null;
  at: string;
}

export interface TimelineEntry {
  id: string;
  kind: TimelineKind;
  source: EvidenceSource;
  at: string; // ISO
  day: string; // patient-local
  title: string;
  details: string[];
}

export interface TimelineNote extends ContextNote {
  note: string;
}

export interface TimelineQuery {
  patientId: string;
  timeZone: string;
  from: string;
  to: string;
  kinds?: TimelineKind[];
  /** Limits sessions to one activity (notes and plans are about the whole day and stay). */
  activityType?: ActivitySession['activity_type'];
}

export const OBSERVATION_LABELS: Record<string, string> = {
  sleep: 'Sleep', fatigue: 'Fatigue', mood: 'Mood', discomfort_illness: 'Discomfort or illness', event: 'Significant event',
  routine: 'Routine change', medication: 'Medication', environment: 'Environment', family_visit: 'Family visit', general: 'General'
};

const EFFECT_TEXT = ['not affecting activities', 'affecting activities a little', 'affecting activities a lot'];

const END_TEXT: Record<string, string> = {
  completed: 'completed', abandoned: 'left early', timeout: 'ended after no answer', interrupted: 'cut short (app closed or reloaded)',
  technical_error: 'technical problem (not counted)'
};

function sessionEntry(log: ActivityLog, s: ActivitySession, q: TimelineQuery): TimelineEntry {
  const day = localDayKey(s.started_at, q.timeZone);
  const items = log.attempts.filter(a => a.session_id === s.id);
  const m = computeMetrics({ sessions: [s], attempts: items }, { patientId: q.patientId, timeZone: q.timeZone });
  const details = [`Level ${s.difficulty} · language ${s.language} · version ${s.activity_version ?? 1}`];
  const parts = [`${m.items.presented} shown`, `${m.items.responded} answered`];
  if (ACTIVITY_LIBRARY[s.activity_type].scoring === 'objective' || m.items.eligibleForAccuracy > 0) {
    parts.push(`${m.firstAttemptAccuracy.numerator} of ${m.items.eligibleForAccuracy} scored answers right first time`);
  }
  if (m.items.skipped) parts.push(`${m.items.skipped} skipped`);
  if (m.items.notUnderstood) parts.push(`${m.items.notUnderstood} not understood by speech recognition`);
  if (m.items.caregiverAssisted) parts.push(`${m.items.caregiverAssisted} with caregiver help`);
  details.push(parts.join(' · '));
  return {
    id: `session:${s.id}`, kind: 'session', source: 'measured', at: s.started_at, day,
    title: `${ACTIVITY_LABELS[s.activity_type]}: ${s.end_reason ? END_TEXT[s.end_reason] : 'in progress or not closed'}`,
    details
  };
}

function planEntry(p: StoredPlan): TimelineEntry {
  const plan = p.plan;
  const details = [plan.context.explanation];
  for (const l of plan.levels) {
    if (l.change !== 'hold' || l.temporaryEasing) details.push(`${ACTIVITY_LABELS[l.activityType]}: ${l.reasons.join(' ')}`);
  }
  for (const n of plan.technicalNotes) details.push(n);
  const length = plan.session.length === 'rest_suggested' ? 'rest suggested' : plan.session.length === 'short' ? 'shorter session' : 'usual session';
  const changed = plan.levels.filter(l => l.change !== 'hold').length;
  return {
    id: `plan:${p.id}`, kind: 'plan', source: 'calculated', at: p.created_at, day: plan.date,
    title: `Plan for ${plan.date}: ${length}, ${changed ? `${changed} level change${changed > 1 ? 's' : ''}` : 'no level changes'} (${plan.algorithm})`,
    details
  };
}

/** Newest first. Notes without a recorded time (from older versions) are counted, not placed. */
export function buildEvidenceTimeline(
  input: { log: ActivityLog; notes: TimelineNote[]; plans: StoredPlan[]; turns?: TimelineTurn[] }, q: TimelineQuery
): { entries: TimelineEntry[]; undatedNotes: number } {
  const kinds = new Set(q.kinds ?? ['session', 'observation', 'plan', 'conversation']);
  const inRange = (day: string) => day >= q.from && day <= q.to;
  const entries: TimelineEntry[] = [];
  const seen = new Set<string>();
  const push = (e: TimelineEntry) => { if (!seen.has(e.id)) { seen.add(e.id); entries.push(e); } };

  if (kinds.has('session')) {
    for (const s of input.log.sessions) {
      if (s.patient_id !== q.patientId || (q.activityType && s.activity_type !== q.activityType)) continue;
      if (inRange(localDayKey(s.started_at, q.timeZone))) push(sessionEntry(input.log, s, q));
    }
  }
  let undatedNotes = 0;
  if (kinds.has('observation')) {
    for (const n of input.notes) {
      if (!n.observed_at) { undatedNotes++; continue; }
      const day = localDayKey(n.observed_at, q.timeZone);
      if (!inRange(day)) continue;
      push({
        id: `observation:${n.id}`, kind: 'observation', source: 'caregiver_reported', at: n.observed_at, day,
        title: `${OBSERVATION_LABELS[n.category] ?? n.category}: ${n.effect === null ? 'effect on activities not stated' : EFFECT_TEXT[n.effect]}`,
        details: n.note ? [n.note] : []
      });
    }
  }
  if (kinds.has('conversation') && !q.activityType) {
    // One entry per question (with its follow-ups), in the order things were said
    const byQuestion = new Map<string, TimelineTurn[]>();
    for (const t of input.turns ?? []) {
      if (t.patient_id !== q.patientId || !inRange(localDayKey(t.at, q.timeZone))) continue;
      const key = `${localDayKey(t.at, q.timeZone)}|${t.question_id.split('#')[0]}`;
      byQuestion.set(key, [...(byQuestion.get(key) ?? []), t]);
    }
    for (const [key, turns] of byQuestion) {
      turns.sort((a, b) => a.at.localeCompare(b.at) || a.turn_no - b.turn_no);
      const distressed = turns.some(t => t.mood === 'distressed');
      const heard = turns.filter(t => t.speaker === 'patient').length;
      push({
        id: `conversation:${key}`, kind: 'conversation', source: 'transcribed', at: turns[0].at, day: key.split('|')[0],
        title: `Conversation: ${heard} answer${heard === 1 ? '' : 's'}${distressed ? ' · the patient seemed upset' : ''}`,
        details: [
          ...turns.map(t => `${t.speaker === 'sneha' ? 'SNEHA' : 'Patient'}: ${t.text}`),
          'Patient words are machine transcriptions (Gemini or the browser) and may contain mistakes.'
        ]
      });
    }
  }
  if (kinds.has('plan')) {
    for (const p of input.plans) if (p.patient_id === q.patientId && inRange(p.date)) push(planEntry(p));
  }
  entries.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
  return { entries, undatedNotes };
}
