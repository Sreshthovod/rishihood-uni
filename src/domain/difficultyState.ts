import { CognitiveActivityType } from '../types/sneha';
import { AdaptivePlan, LevelDecision } from './adaptation';

/**
 * Stored plans are the record of every level change: the levels at the start of a day are
 * the levels decided by the first plan of the previous planned day. Nothing else changes a
 * level, so levels move at most once per activity per day and every change has a reason.
 */

export interface StoredPlan {
  /** plan:<patient>:<date>:<note ids or "none">, one row per distinct plan of a day. */
  id: string;
  patient_id: string;
  date: string;
  created_at: string;
  plan: AdaptivePlan;
}

export const storedPlanId = (plan: AdaptivePlan) =>
  `plan:${plan.patientId}:${plan.date}:${plan.inputs.noteIds.join('+') || 'none'}`;

export const toStoredPlan = (plan: AdaptivePlan, createdAt: string): StoredPlan =>
  ({ id: storedPlanId(plan), patient_id: plan.patientId, date: plan.date, created_at: createdAt, plan });

/** The first plan made for each day (ties broken by id, so the choice is deterministic). */
function firstPlanOf(plans: StoredPlan[], patientId: string, date: string): StoredPlan | undefined {
  return plans
    .filter(p => p.patient_id === patientId && p.date === date)
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))[0];
}

/**
 * Inputs for planning `date`: the levels at the start of the day, and, if a plan was already
 * made today, its level decisions (which are kept). `fallback` covers a patient with no plans yet.
 */
export function levelsForDate(
  plans: StoredPlan[], patientId: string, date: string, fallback: Record<CognitiveActivityType, number>
): { baseline: Record<CognitiveActivityType, number>; decided?: LevelDecision[] } {
  const today = firstPlanOf(plans, patientId, date);
  if (today) {
    const baseline = { ...fallback };
    for (const l of today.plan.levels) baseline[l.activityType] = l.baselineBefore;
    return { baseline, decided: today.plan.levels };
  }
  const earlierDates = [...new Set(plans.filter(p => p.patient_id === patientId && p.date < date).map(p => p.date))].sort();
  const previous = earlierDates.length ? firstPlanOf(plans, patientId, earlierDates[earlierDates.length - 1]) : undefined;
  const baseline = { ...fallback };
  for (const l of previous?.plan.levels ?? []) baseline[l.activityType] = l.baselineAfter;
  return { baseline };
}

/** Levels the games use today. */
export function todayLevels(plan: AdaptivePlan, fallback: Record<CognitiveActivityType, number>): Record<CognitiveActivityType, number> {
  const levels = { ...fallback };
  for (const l of plan.levels) levels[l.activityType] = l.todayLevel;
  return levels;
}
