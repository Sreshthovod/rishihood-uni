import { CognitiveActivityType } from '../types/sneha';
import { ActivityLog, RecordedActivityType } from './activityLog';
import { ACTIVITY_LIBRARY } from './activityLibrary';

/**
 * Basic daily plan: which activities today, at what level, and why.
 * Deterministic: identical inputs give the identical plan. The adaptation rules
 * (fatigue, performance, caregiver context) arrive in Prompt 7; this layer only decides
 * what is possible with the patient's own data and orders it for variety.
 */

export interface PlanInput {
  date: string; // YYYY-MM-DD, patient's local date
  patientId: string;
  /** Family members with a photo + confirmed Memory Bank photos. */
  photoCount: number;
  routineSteps: number;
  /** Built-in items still available after this patient's content exclusions. */
  availableBuiltIn: Record<'object_recognition' | 'pattern_sequence' | 'story_recall', number>;
  difficulty: Record<CognitiveActivityType, number>;
  log: ActivityLog;
  /** How many games after the guided conversation. */
  maxGames?: number;
}

export interface PlannedActivity {
  activityType: RecordedActivityType;
  activityVersion: number;
  plannedDifficulty: number;
  reason: string;
}

export interface UnavailableActivity {
  activityType: RecordedActivityType;
  reason: string;
}

export interface DailyPlan {
  date: string;
  patientId: string;
  algorithm: 'basic-availability-v1';
  activities: PlannedActivity[];
  unavailable: UnavailableActivity[];
}

export const GAMES: CognitiveActivityType[] = ['photo_recall', 'routine_recall', 'story_recall', 'object_recognition', 'pattern_sequence'];

export function unavailableReason(type: CognitiveActivityType, input: Pick<PlanInput, 'photoCount' | 'routineSteps' | 'availableBuiltIn'>): string | null {
  switch (type) {
    case 'photo_recall':
      return input.photoCount === 0 ? 'Needs at least one family photo or confirmed photo memory.' : null;
    case 'routine_recall':
      return input.routineSteps < 2 ? 'Needs at least two daily routine steps.' : null;
    default:
      return input.availableBuiltIn[type] === 0 ? 'All items were removed for this patient.' : null;
  }
}

/** Most recent session start per activity for this patient (ISO strings compare chronologically). */
export function lastPlayed(log: ActivityLog, patientId: string): Map<RecordedActivityType, string> {
  const last = new Map<RecordedActivityType, string>();
  for (const s of log.sessions) {
    if (s.patient_id !== patientId) continue;
    const prev = last.get(s.activity_type);
    if (!prev || s.started_at > prev) last.set(s.activity_type, s.started_at);
  }
  return last;
}

export function buildDailyPlan(input: PlanInput): DailyPlan {
  const maxGames = input.maxGames ?? 3;
  const played = lastPlayed(input.log, input.patientId);
  const unavailable: UnavailableActivity[] = [];
  const candidates: CognitiveActivityType[] = [];

  for (const type of GAMES) {
    const why = unavailableReason(type, input);
    if (why) unavailable.push({ activityType: type, reason: why });
    else candidates.push(type);
  }

  // Least recently played first; never-played first of all; ties keep the library order.
  const order = (t: CognitiveActivityType) => played.get(t) ?? '';
  const games = [...candidates]
    .sort((a, b) => (order(a) === order(b) ? GAMES.indexOf(a) - GAMES.indexOf(b) : order(a) < order(b) ? -1 : 1))
    .slice(0, maxGames);

  const activities: PlannedActivity[] = [
    {
      activityType: 'conversation', activityVersion: ACTIVITY_LIBRARY.conversation.version, plannedDifficulty: 1,
      reason: 'Starts the day with familiar conversation; answers are not scored.'
    },
    ...games.map(type => {
      const last = played.get(type);
      return {
        activityType: type,
        activityVersion: ACTIVITY_LIBRARY[type].version,
        plannedDifficulty: input.difficulty[type],
        reason: last ? `Not played since ${last.slice(0, 10)}.` : 'Not played yet.'
      };
    })
  ];

  return { date: input.date, patientId: input.patientId, algorithm: 'basic-availability-v1', activities, unavailable };
}
