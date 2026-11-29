import { describe, it, expect } from 'vitest';
import { buildAdaptivePlan, AdaptationInput } from './adaptation';
import { levelsForDate, storedPlanId, todayLevels, toStoredPlan, StoredPlan } from './difficultyState';
import { ActivityLog } from './activityLog';
import { CognitiveActivityType } from '../types/sneha';

const P = 'patient-a';
const fallback: Record<CognitiveActivityType, number> = {
  photo_recall: 2, object_recognition: 2, pattern_sequence: 2, story_recall: 2, routine_recall: 1
};

let seq = 0;
/** Two good photo-recall sessions on the two days before `date`. */
function goodLog(days: string[]): ActivityLog {
  const log: ActivityLog = { sessions: [], attempts: [] };
  for (const day of days) {
    const s = {
      id: `s-${++seq}`, patient_id: P, activity_type: 'photo_recall' as const, activity_version: 1, difficulty: 2,
      language: 'en', started_at: `${day}T04:00:00.000Z`, ended_at: `${day}T04:05:00.000Z`, end_reason: 'completed' as const
    };
    log.sessions.push(s);
    for (let i = 0; i < 6; i++) {
      log.attempts.push({
        id: `a-${++seq}`, session_id: s.id, patient_id: P, item_index: i, attempt_no: 1, content_id: null, difficulty: 2,
        outcome: 'correct', response_ms: 2000, hints_used: 0, input_mode: 'tap', asr_confidence: null, responded_at: s.started_at
      });
    }
  }
  return log;
}

const plan = (date: string, log: ActivityLog, plans: StoredPlan[], over: Partial<AdaptationInput> = {}) => {
  const { baseline, decided } = levelsForDate(plans, P, date, fallback);
  return buildAdaptivePlan({
    date, now: `${date}T03:00:00.000Z`, timeZone: 'Asia/Kolkata', patientId: P, voiceLanguage: 'en',
    photoCount: 2, routineSteps: 3, availableBuiltIn: { object_recognition: 5, pattern_sequence: 5, story_recall: 5 },
    baseline, decided, notes: [], log, ...over
  });
};

describe('levelsForDate', () => {
  it('uses the fallback for a patient with no plans', () => {
    expect(levelsForDate([], P, '2026-10-20', fallback)).toEqual({ baseline: fallback });
  });

  it('carries the previous planned day\'s decision into the next day, once', () => {
    const log = goodLog(['2026-10-17', '2026-10-18']);
    const day1 = plan('2026-10-20', log, []);
    expect(day1.levels.find(l => l.activityType === 'photo_recall')!.baselineAfter).toBe(3);
    const stored = [toStoredPlan(day1, '2026-10-20T03:00:00.000Z')];

    // Generating the same day's plan again does not step up a second time.
    const again = plan('2026-10-20', log, stored);
    expect(again).toEqual(day1);
    expect(storedPlanId(again)).toBe(stored[0].id);

    // Next day starts from level 3; level-3 practice does not exist yet, so it holds.
    const day2 = plan('2026-10-21', log, stored);
    const photo = day2.levels.find(l => l.activityType === 'photo_recall')!;
    expect(photo).toMatchObject({ baselineBefore: 3, baselineAfter: 3, change: 'hold' });
    expect(todayLevels(day2, fallback).photo_recall).toBe(3);
  });

  it('a skipped day does not lose the level, and other patients\' plans are ignored', () => {
    const log = goodLog(['2026-10-17', '2026-10-18']);
    const day1 = plan('2026-10-20', log, []);
    const other = { ...toStoredPlan({ ...day1, patientId: 'other' }, '2026-10-22T01:00:00.000Z'), patient_id: 'other', date: '2026-10-22' };
    const stored = [toStoredPlan(day1, '2026-10-20T03:00:00.000Z'), other];
    expect(levelsForDate(stored, P, '2026-10-25', fallback).baseline.photo_recall).toBe(3);
  });

  it('keeps the first plan of a day when a later note creates a second plan', () => {
    const log = goodLog(['2026-10-17', '2026-10-18']);
    const first = plan('2026-10-20', log, []);
    const stored = [toStoredPlan(first, '2026-10-20T03:00:00.000Z')];
    const second = plan('2026-10-20', log, stored, {
      now: '2026-10-20T08:00:00.000Z', notes: [{ id: 'n1', observed_at: '2026-10-20T07:00:00.000Z', category: 'sleep', effect: 1 }]
    });
    stored.push(toStoredPlan(second, '2026-10-20T08:00:00.000Z'));
    expect(stored[1].id).not.toBe(stored[0].id);
    expect(todayLevels(second, fallback).photo_recall).toBe(2); // eased today
    expect(levelsForDate(stored, P, '2026-10-21', fallback).baseline.photo_recall).toBe(3); // decision kept
  });
});
