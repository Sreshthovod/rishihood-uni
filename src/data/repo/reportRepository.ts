import { ReportAggregate } from '../../shared/report/types';
import { SnehaDB } from './db';

/** Reports kept on this device. UI code depends on this, not on Dexie. */
export interface ReportRepository {
  listReports(patientId: string): Promise<ReportAggregate[]>;
  getReport(id: string): Promise<ReportAggregate | null>;
  /**
   * New report (baseUpdatedAt null): saved only if the id is free. Change: saved only if the stored
   * report still has `baseUpdatedAt` (another tab or a double click cannot overwrite it).
   */
  saveReport(report: ReportAggregate, baseUpdatedAt: string | null): Promise<'saved' | 'exists' | 'conflict'>;
  deletePatientData(patientId: string): Promise<void>;
}

const strip = ({ id: _id, patient_id: _p, ...agg }: ReportAggregate & { id: string; patient_id: string }): ReportAggregate => agg;

export function createDexieReportRepository(db: SnehaDB): ReportRepository {
  return {
    async listReports(patientId) {
      const rows = await db.reports.where('patient_id').equals(patientId).toArray();
      return rows.map(strip).sort((a, b) => b.report.created_at.localeCompare(a.report.created_at));
    },
    async getReport(id) {
      const row = await db.reports.get(id);
      return row ? strip(row) : null;
    },
    saveReport: (report, baseUpdatedAt) =>
      db.transaction('rw', db.reports, async () => {
        const stored = await db.reports.get(report.report.id);
        if (baseUpdatedAt === null && stored) return 'exists' as const;
        if (baseUpdatedAt !== null && stored?.report.updated_at !== baseUpdatedAt) return 'conflict' as const;
        await db.reports.put({ ...report, id: report.report.id, patient_id: report.report.patient_id });
        return 'saved' as const;
      }),
    async deletePatientData(patientId) {
      await db.reports.where('patient_id').equals(patientId).delete();
    }
  };
}
