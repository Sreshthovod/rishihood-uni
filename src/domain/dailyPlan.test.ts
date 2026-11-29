import { describe, it, expect } from 'vitest';
import { buildDailyPlan, PlanInput } from './dailyPlan';
import { ACTIVITY_LIBRARY } from './activityLibrary';
import { ActivitySession } from './activityLog';

const session = (type: ActivitySession['activity_type'], startedAt: string, patient = 'p1'): ActivitySession => ({
  id: `${type}-${startedAt}`, patient_id: patient, activity_type: type, difficulty: 1, language: 'as',
  started_at: startedAt, ended_at: null, end_reason: 'completed'
});

const base: PlanInput = {
  date: '2026-10-22', patientId: 'p1', photoCount: 2, routineSteps: 4,
  availableBuiltIn: { object_recognition: 5, pattern_sequence: 4, story_recall: 3 },
  difficulty: { photo_recall: 2, routine_recall: 1, story_recall: 2, object_recognition: 2, pattern_sequence: 1 },
  log: { sessions: [], attempts: [] }
};

describe('activity library', () => {
  it('describes every recorded activity, unreviewed, with a version and scoring method', () => {
    for (const def of Object.values(ACTIVITY_LIBRARY)) {
      expect(def.version).toBeGreaterThanOrEqual(1);
      expect(def.reviewStatus).toBe('prototype');
      expect(['objective', 'not_scorable', 'mixed']).toContain(def.scoring);
    }
    expect(ACTIVITY_LIBRARY.conversation.scoring).toBe('mixed');
  });
});

describe('daily plan', () => {
  it('starts with the guided conversation and plans up to three games at their current level', () => {
    const plan = buildDailyPlan(base);
    expect(plan.activities.map(a => a.activityType)).toEqual(['conversation', 'photo_recall', 'routine_recall', 'story_recall']);
    expect(plan.activities[1]).toMatchObject({ plannedDifficulty: 2, activityVersion: 1, reason: 'Not played yet.' });
    expect(plan.unavailable).toEqual([]);
  });

  it('leaves out activities the patient data cannot support, and says why', () => {
    const plan = buildDailyPlan({ ...base, photoCount: 0, routineSteps: 1, availableBuiltIn: { ...base.availableBuiltIn, story_recall: 0 } });
    expect(plan.activities.map(a => a.activityType)).toEqual(['conversation', 'object_recognition', 'pattern_sequence']);
    expect(plan.unavailable.map(u => u.activityType)).toEqual(['photo_recall', 'routine_recall', 'story_recall']);
    expect(plan.unavailable[0].reason).toMatch(/photo/);
  });

  it('prefers the least recently played activities using the recorded history', () => {
    const log = { sessions: [
      session('photo_recall', '2026-10-21T05:00:00Z'),
      session('routine_recall', '2026-10-20T05:00:00Z'),
      session('story_recall', '2026-10-21T06:00:00Z'),
      session('object_recognition', '2026-10-19T05:00:00Z'),
      session('pattern_sequence', '2026-10-18T05:00:00Z', 'someone-else')
    ], attempts: [] };
    const plan = buildDailyPlan({ ...base, log });
    expect(plan.activities.slice(1).map(a => a.activityType)).toEqual(['pattern_sequence', 'object_recognition', 'routine_recall']);
    expect(plan.activities[2].reason).toBe('Not played since 2026-10-19.');
  });

  it('is deterministic', () => {
    expect(buildDailyPlan(base)).toEqual(buildDailyPlan(base));
  });
});
