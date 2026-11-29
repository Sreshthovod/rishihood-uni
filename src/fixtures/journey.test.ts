import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { buildSyntheticJourney, JOURNEY_PATIENT_ID } from './journey';
import { SnehaDB } from '../data/repo/db';
import { createDexieActivityLogRepository } from '../data/repo/activityLogRepository';
import { computeMetrics, summarizeByActivity } from '../domain/metrics';
import { buildDailyPlan } from '../domain/dailyPlan';
import { usableForActivities } from '../domain/memoryBank';

const q = { patientId: JOURNEY_PATIENT_ID, timeZone: 'Asia/Kolkata' };

describe('synthetic Day 0 → Day 1 → Day 2 journey', () => {
  it('persists every record and reads the same log back', async () => {
    const { log } = buildSyntheticJourney();
    const db = new SnehaDB('journey');
    const repo = createDexieActivityLogRepository(db);
    await repo.importLog(log);
    await repo.importLog(log); // a retried import does not duplicate anything
    const loaded = await repo.load();
    expect(loaded.sessions).toHaveLength(5);
    expect(loaded.attempts).toHaveLength(log.attempts.length);
    expect(new Set(loaded.attempts.map(a => a.id)).size).toBe(log.attempts.length);
    await db.delete();
  });

  it('feeds the analytics: hand-checked totals from the raw records', () => {
    const { log } = buildSyntheticJourney();
    const m = computeMetrics(log, q);
    expect(m.sessions).toMatchObject({ started: 5, completed: 4 });
    expect(m.completionRate.value).toBeCloseTo(4 / 5);
    expect(m.items).toMatchObject({
      presented: 12, responded: 10, skipped: 1, abandoned: 1, notUnderstood: 0, unscorable: 3, caregiverAssisted: 1, eligibleForAccuracy: 5
    });
    // story ✓, cup ✗ then ✓, umbrella ✓, two routine steps ✓ → 4 of 5 right first time
    expect(m.firstAttemptAccuracy).toMatchObject({ numerator: 4, denominator: 5, status: 'calculated' });
    expect(m.eventualAccuracy).toMatchObject({ numerator: 5, denominator: 5 });
    expect(m.assistanceRate).toMatchObject({ numerator: 1, denominator: 5 });

    const day1 = computeMetrics(log, { ...q, from: '2026-10-20', to: '2026-10-20' });
    expect(day1.sessions.started).toBe(2);
    expect(summarizeByActivity(log, q).map(r => r.activityType).sort())
      .toEqual(['conversation', 'object_recognition', 'photo_recall', 'routine_recall', 'story_recall']);
  });

  it('feeds the planner: Day 3 favours what was played least recently', () => {
    const { profile, memories, log } = buildSyntheticJourney();
    const plan = buildDailyPlan({
      date: '2026-10-22', patientId: JOURNEY_PATIENT_ID,
      photoCount: profile.familyMembers.length + usableForActivities(memories, JOURNEY_PATIENT_ID).filter(m => m.media_id).length,
      routineSteps: profile.routine.length,
      availableBuiltIn: { object_recognition: 5, pattern_sequence: 4, story_recall: 3 },
      difficulty: { photo_recall: 1, routine_recall: 1, story_recall: 2, object_recognition: 2, pattern_sequence: 1 },
      log
    });
    expect(plan.activities.map(a => a.activityType)).toEqual(['conversation', 'pattern_sequence', 'object_recognition', 'photo_recall']);
    expect(plan.activities[2].reason).toBe('Not played since 2026-10-20.');
  });

  it('is fully deterministic', () => {
    expect(buildSyntheticJourney()).toEqual(buildSyntheticJourney());
  });
});
