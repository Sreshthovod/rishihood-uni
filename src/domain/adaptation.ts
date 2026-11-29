import { CognitiveActivityType } from '../types/sneha';
import { ActivityLog, RecordedActivityType } from './activityLog';
import { ACTIVITY_LIBRARY } from './activityLibrary';
import { computeMetrics, localDayKey } from './metrics';
import { GAMES, lastPlayed, PlanInput, unavailableReason } from './dailyPlan';

/**
 * Activity adaptation for the next session: deterministic, conservative and explained.
 *
 * - Levels move at most one step per activity per day, and only after enough comparable
 *   practice (same activity, version, language and level, over at least two days).
 * - Caregiver context can make today easier or shorter, never harder.
 * - Missing context is reported as unknown, never as "no symptoms".
 * - Recognition failures, skips, interruptions and caregiver-assisted answers are not
 *   performance (see metrics.ts), and nothing here is a statement about cognitive change.
 * No language model is involved, so there is no model or network failure to fall back from.
 */

export const ADAPTATION_ALGORITHM = 'adapt-v1';

export const ADAPTATION_CONFIG = {
  windowDays: 14,
  minEligibleItems: 10,
  minSessions: 2,
  minDays: 2,
  stepUpAccuracy: 0.85,
  maxAssistanceForStepUp: 0.2,
  stepDownAccuracy: 0.5,
  contextHours: 24,
  recognitionTroubleRate: 0.3,
  minVoiceAnswersForTroubleNote: 5,
  standardGames: 3,
  shortGames: 2
} as const;

/** A caregiver note as the engine sees it. effect: 0 none, 1 a little, 2 a lot, null not stated. */
export interface ContextNote {
  id: string;
  observed_at: string | null;
  category: string;
  effect: 0 | 1 | 2 | null;
}

export interface AdaptationInput extends Pick<PlanInput, 'photoCount' | 'routineSteps' | 'availableBuiltIn'> {
  date: string;      // patient-local YYYY-MM-DD the plan is for
  now: string;       // ISO time of planning (for the caregiver-context window)
  timeZone: string;
  patientId: string;
  voiceLanguage: string;
  /** Levels at the start of `date` (see difficultyState.ts). */
  baseline: Record<CognitiveActivityType, number>;
  notes: ContextNote[];
  log: ActivityLog;
  /** Level decisions already made for `date` by an earlier plan; reused unchanged. */
  decided?: LevelDecision[];
}

export type ContextState = 'unknown' | 'no_effect' | 'not_stated' | 'some_effect' | 'strong_effect';

export interface LevelDecision {
  activityType: CognitiveActivityType;
  activityVersion: number;
  baselineBefore: number;
  baselineAfter: number;
  change: 'up' | 'down' | 'hold';
  /** Level used today; lower than baselineAfter when today is eased for context. */
  todayLevel: number;
  temporaryEasing: boolean;
  reasons: string[];
  evidence: {
    sessions: number;
    days: number;
    eligibleItems: number;
    firstAttemptAccuracy: number | null;
    assistanceRate: number | null;
  };
}

export interface AdaptivePlan {
  algorithm: typeof ADAPTATION_ALGORITHM;
  config: typeof ADAPTATION_CONFIG;
  date: string;
  patientId: string;
  /** Record ids the decisions were based on, sorted (for audit and reproducibility). */
  inputs: { sessionIds: string[]; noteIds: string[] };
  context: { state: ContextState; explanation: string };
  session: { length: 'standard' | 'short' | 'rest_suggested'; games: number; breaksOffered: boolean; hintsOfferedEarly: boolean };
  /** Conversation first, then the selected games in order. */
  activities: { activityType: RecordedActivityType; todayLevel: number; reason: string }[];
  levels: LevelDecision[];
  deprioritised: { activityType: CognitiveActivityType; reason: string }[];
  unavailable: { activityType: CognitiveActivityType; reason: string }[];
  technicalNotes: string[];
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function readContext(notes: ContextNote[], nowIso: string): { state: ContextState; explanation: string; ids: string[] } {
  const now = Date.parse(nowIso);
  const recent = notes.filter(n => {
    if (!n.observed_at) return false;
    const t = Date.parse(n.observed_at);
    return t <= now && now - t <= ADAPTATION_CONFIG.contextHours * 3600_000;
  });
  const ids = recent.map(n => n.id).sort();
  if (recent.length === 0) {
    return { state: 'unknown', ids, explanation: 'No caregiver note in the last 24 hours, so this plan does not know how the patient is feeling today.' };
  }
  const effects = recent.map(n => n.effect);
  if (effects.includes(2)) {
    return { state: 'strong_effect', ids, explanation: 'A caregiver noted something affecting today a lot, so rest is suggested and nothing is made harder.' };
  }
  if (effects.includes(1)) {
    return { state: 'some_effect', ids, explanation: 'A caregiver noted something affecting today a little, so the session is shorter and a little easier, with breaks offered.' };
  }
  if (effects.includes(null)) {
    return { state: 'not_stated', ids, explanation: 'A caregiver wrote a note today without saying how it affects activities, so levels are kept as they are.' };
  }
  return { state: 'no_effect', ids, explanation: 'A caregiver noted today that nothing is affecting activities.' };
}

function decideLevel(type: CognitiveActivityType, input: AdaptationInput, context: ContextState, available: boolean): LevelDecision {
  const c = ADAPTATION_CONFIG;
  const def = ACTIVITY_LIBRARY[type];
  const [min, max] = def.difficultyRange;
  const level = Math.min(max, Math.max(min, input.baseline[type]));
  const window = { from: addDays(input.date, -c.windowDays), to: addDays(input.date, -1) };
  const comparable = computeMetrics(input.log, {
    patientId: input.patientId, timeZone: input.timeZone, activityType: type, difficulty: level,
    language: input.voiceLanguage, activityVersion: def.version, excludeInterrupted: true, ...window
  });
  const anyRecent = computeMetrics(input.log, { patientId: input.patientId, timeZone: input.timeZone, activityType: type, ...window });

  const usableSessions = comparable.sessions.started - comparable.sessions.excludedTechnical;
  const evidence = {
    sessions: usableSessions,
    days: comparable.sessions.activeDays,
    eligibleItems: comparable.items.eligibleForAccuracy,
    firstAttemptAccuracy: comparable.firstAttemptAccuracy.value,
    assistanceRate: comparable.assistanceRate.value
  };

  const reasons: string[] = [];
  let after = level;
  let change: LevelDecision['change'] = 'hold';

  if (!available) {
    reasons.push('Not available today; level unchanged.');
  } else if (
    evidence.eligibleItems < c.minEligibleItems || usableSessions < c.minSessions || evidence.days < c.minDays ||
    evidence.firstAttemptAccuracy === null
  ) {
    reasons.push(
      `Not enough comparable practice at level ${level} yet (${evidence.eligibleItems} scored answers over ${evidence.days} day(s); ` +
      `needs ${c.minEligibleItems} over ${c.minDays} days), so the level stays the same.`
    );
    if (anyRecent.sessions.started > comparable.sessions.started) {
      reasons.push('Some recent sessions were at another level, in another language, an older activity version, or cut short, and are not compared.');
    }
  } else {
    const acc = evidence.firstAttemptAccuracy;
    const assist = evidence.assistanceRate ?? 0;
    if (acc >= c.stepUpAccuracy && assist <= c.maxAssistanceForStepUp && level < max) {
      if (context === 'unknown' || context === 'no_effect') {
        after = level + 1;
        change = 'up';
        reasons.push(`Answered ${pct(acc)} right first time at level ${level} over ${evidence.days} days with little help, so one level harder.`);
      } else {
        reasons.push(`Ready for one level harder (${pct(acc)} right first time), but not today because of the caregiver's note.`);
      }
    } else if (acc <= c.stepDownAccuracy && level > min) {
      after = level - 1;
      change = 'down';
      reasons.push(`Level ${level} was hard over ${evidence.days} days (${pct(acc)} right first time), so one level easier to keep it enjoyable.`);
    } else {
      reasons.push(`Comfortable at level ${level} (${pct(acc)} right first time over ${evidence.days} days), so the level stays the same.`);
    }
  }

  return { activityType: type, activityVersion: def.version, baselineBefore: level, baselineAfter: after, change, todayLevel: after, temporaryEasing: false, reasons, evidence };
}

/** Today-only easing from caregiver context. Never changes the stored level. */
function applyEasing(decision: LevelDecision, context: ContextState, available: boolean): LevelDecision {
  const [min] = ACTIVITY_LIBRARY[decision.activityType].difficultyRange;
  const reasons = decision.reasons.filter(r => !r.startsWith('For today only'));
  const ease = available && (context === 'some_effect' || context === 'strong_effect') && decision.baselineAfter > min;
  const todayLevel = ease ? decision.baselineAfter - 1 : decision.baselineAfter;
  if (ease) reasons.push(`For today only, level ${todayLevel} because of the caregiver's note.`);
  return { ...decision, todayLevel, temporaryEasing: ease, reasons };
}

export function buildAdaptivePlan(input: AdaptationInput): AdaptivePlan {
  const c = ADAPTATION_CONFIG;
  const context = readContext(input.notes, input.now);
  const windowStart = addDays(input.date, -c.windowDays);
  const dayBefore = addDays(input.date, -1);

  const windowSessions = input.log.sessions.filter(s => {
    if (s.patient_id !== input.patientId) return false;
    const day = localDayKey(s.started_at, input.timeZone);
    return day >= windowStart && day <= dayBefore;
  });

  const unavailable: AdaptivePlan['unavailable'] = [];
  const levels = GAMES.map(type => {
    const why = unavailableReason(type, input);
    if (why) unavailable.push({ activityType: type, reason: why });
    // Levels are decided once per day: a plan rebuilt later the same day keeps them.
    const decided = input.decided?.find(d => d.activityType === type);
    return applyEasing(decided ?? decideLevel(type, input, context.state, !why), context.state, !why);
  });

  // Variety: least recently played first. Activities left early twice in a row go last.
  const played = lastPlayed(input.log, input.patientId);
  const deprioritised: AdaptivePlan['deprioritised'] = [];
  const leftEarlyTwice = (type: CognitiveActivityType) => {
    const last2 = windowSessions
      .filter(s => s.activity_type === type && s.end_reason !== null)
      .sort((a, b) => b.started_at.localeCompare(a.started_at))
      .slice(0, 2);
    return last2.length === 2 && last2.every(s => s.end_reason === 'abandoned');
  };
  const candidates = GAMES.filter(type => !unavailable.some(u => u.activityType === type));
  for (const type of candidates) {
    if (leftEarlyTwice(type)) deprioritised.push({ activityType: type, reason: 'Left early the last two times, so offered after the others.' });
  }
  const rank = (t: CognitiveActivityType) => [deprioritised.some(d => d.activityType === t) ? 1 : 0, played.get(t) ?? '', GAMES.indexOf(t)] as const;
  const ordered = [...candidates].sort((a, b) => {
    const [da, pa, ia] = rank(a);
    const [db, pb, ib] = rank(b);
    return da - db || (pa < pb ? -1 : pa > pb ? 1 : 0) || ia - ib;
  });

  const games = context.state === 'strong_effect' ? 0 : context.state === 'some_effect' ? c.shortGames : c.standardGames;
  const session: AdaptivePlan['session'] = {
    length: context.state === 'strong_effect' ? 'rest_suggested' : context.state === 'some_effect' ? 'short' : 'standard',
    games,
    breaksOffered: true,
    hintsOfferedEarly: context.state === 'some_effect' || context.state === 'strong_effect'
  };

  const activities: AdaptivePlan['activities'] = [
    { activityType: 'conversation', todayLevel: 1, reason: 'Familiar conversation to start; answers are not scored.' },
    ...ordered.slice(0, games).map(type => {
      const decision = levels.find(l => l.activityType === type)!;
      const last = played.get(type);
      return {
        activityType: type,
        todayLevel: decision.todayLevel,
        reason: last ? `Not played since ${localDayKey(last, input.timeZone)}.` : 'Not played yet.'
      };
    })
  ];

  // Speech recognition trouble is a technical matter, not a change in the person.
  const technicalNotes: string[] = [];
  const windowIds = new Set(windowSessions.map(s => s.id));
  const voice = input.log.attempts.filter(a => windowIds.has(a.session_id) && a.input_mode === 'voice');
  const failed = voice.filter(a => a.outcome === 'recognition_failed').length;
  if (voice.length >= c.minVoiceAnswersForTroubleNote && failed / voice.length >= c.recognitionTroubleRate) {
    technicalNotes.push(
      `Speech recognition did not understand ${failed} of ${voice.length} spoken answers recently. This is a technical issue, not a sign of change; the on-screen buttons may be easier.`
    );
  }

  return {
    algorithm: ADAPTATION_ALGORITHM,
    config: ADAPTATION_CONFIG,
    date: input.date,
    patientId: input.patientId,
    inputs: { sessionIds: windowSessions.map(s => s.id).sort(), noteIds: context.ids },
    context: { state: context.state, explanation: context.explanation },
    session,
    activities,
    levels,
    deprioritised,
    unavailable,
    technicalNotes
  };
}
