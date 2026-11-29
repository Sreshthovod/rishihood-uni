import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SnehaDB } from './db';
import { createDexiePlanRepository } from './planRepository';
import { buildAdaptivePlan } from '../../domain/adaptation';
import { toStoredPlan } from '../../domain/difficultyState';

let db: SnehaDB;
let dbCount = 0;
beforeEach(() => { db = new SnehaDB(`plan-test-${++dbCount}`); });
afterEach(async () => { await db.delete(); });

const plan = (patientId: string) => buildAdaptivePlan({
  date: '2026-10-20', now: '2026-10-20T03:00:00.000Z', timeZone: 'Asia/Kolkata', patientId, voiceLanguage: 'en',
  photoCount: 1, routineSteps: 2, availableBuiltIn: { object_recognition: 1, pattern_sequence: 1, story_recall: 1 },
  baseline: { photo_recall: 2, object_recognition: 2, pattern_sequence: 2, story_recall: 2, routine_recall: 1 },
  notes: [], log: { sessions: [], attempts: [] }
});

describe('plan repository', () => {
  it('keeps the first record when the same plan is saved twice, even concurrently', async () => {
    const repo = createDexiePlanRepository(db);
    const first = toStoredPlan(plan('p1'), '2026-10-20T03:00:00.000Z');
    const second = { ...first, created_at: '2026-10-20T03:00:05.000Z' };
    const saved = await Promise.all([repo.savePlanIfAbsent(first), repo.savePlanIfAbsent(second)]);
    expect(saved.filter(Boolean)).toHaveLength(1);
    const rows = await repo.loadPlans('p1');
    expect(rows).toHaveLength(1);
    expect(rows[0].created_at).toBe(first.created_at);
  });

  it('loads and deletes per patient', async () => {
    const repo = createDexiePlanRepository(db);
    await repo.savePlanIfAbsent(toStoredPlan(plan('p1'), '2026-10-20T03:00:00.000Z'));
    await repo.savePlanIfAbsent(toStoredPlan(plan('p2'), '2026-10-20T03:00:00.000Z'));
    await repo.deletePatientData('p1');
    expect(await repo.loadPlans('p1')).toEqual([]);
    expect(await repo.loadPlans('p2')).toHaveLength(1);
  });
});
