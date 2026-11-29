import { StoredPlan } from '../../domain/difficultyState';
import { SnehaDB } from './db';

/** Daily plans, kept as the record of every level decision. UI code depends on this, not on Dexie. */
export interface PlanRepository {
  loadPlans(patientId: string): Promise<StoredPlan[]>;
  /** Saves a plan unless one with the same id exists: the first record of a decision is kept. */
  savePlanIfAbsent(plan: StoredPlan): Promise<boolean>;
  deletePatientData(patientId: string): Promise<void>;
}

export function createDexiePlanRepository(db: SnehaDB): PlanRepository {
  return {
    loadPlans: patientId => db.plans.where('patient_id').equals(patientId).toArray(),
    savePlanIfAbsent: plan =>
      db.transaction('rw', db.plans, async () => {
        if (await db.plans.get(plan.id)) return false;
        await db.plans.add(plan);
        return true;
      }),
    async deletePatientData(patientId) {
      await db.plans.where('patient_id').equals(patientId).delete();
    }
  };
}
