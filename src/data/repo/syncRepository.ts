import { SyncStore } from '../../services/sync/engine';
import { PatientSyncMeta } from '../../services/sync/types';
import { SnehaDB } from './db';

const metaKey = (patientId: string) => `sync:${patientId}`;

/** Sync bookkeeping on this device (what the server accepted, cursor, access state). */
export function createDexieSyncStore(db: SnehaDB): SyncStore & { deletePatientData(patientId: string): Promise<void> } {
  return {
    rows: patientId => db.sync.where('patient_id').equals(patientId).toArray(),
    async putRows(rows) { if (rows.length) await db.sync.bulkPut(rows); },
    async meta(patientId) {
      const row = await db.meta.get(metaKey(patientId));
      return (row?.value as PatientSyncMeta | undefined) ?? null;
    },
    async setMeta(meta) { await db.meta.put({ key: metaKey(meta.patient_id), value: meta }); },
    async deletePatientData(patientId) {
      await db.transaction('rw', db.sync, db.meta, async () => {
        await db.sync.where('patient_id').equals(patientId).delete();
        await db.meta.delete(metaKey(patientId));
      });
    }
  };
}
