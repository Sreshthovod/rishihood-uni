import { MemoryRecord } from '../../domain/memoryBank';
import { MediaRow, SnehaDB } from './db';

/** Storage boundary for the Memory Bank and its photos. UI code depends on this, not on Dexie. */
export interface MemoryRepository {
  loadMemories(): Promise<MemoryRecord[]>;
  saveMemory(memory: MemoryRecord): Promise<void>;
  saveMedia(media: MediaRow): Promise<void>;
  getMedia(id: string): Promise<MediaRow | undefined>;
  deleteMedia(id: string): Promise<void>;
  /** Saves a memory and deletes media it no longer references, in one transaction. */
  saveMemoryReplacingMedia(memory: MemoryRecord, removedMediaId: string | null): Promise<void>;
  /** Removes every memory and photo of one patient (e.g. leaving the demo). */
  deletePatientData(patientId: string): Promise<void>;
  importMemories(memories: MemoryRecord[]): Promise<void>;
}

export function createDexieMemoryRepository(db: SnehaDB): MemoryRepository {
  return {
    loadMemories: () => db.memories.toArray(),
    saveMemory: async memory => { await db.memories.put(memory); },
    saveMedia: async media => { await db.media.put(media); },
    getMedia: id => db.media.get(id),
    deleteMedia: async id => { await db.media.delete(id); },
    async saveMemoryReplacingMedia(memory, removedMediaId) {
      await db.transaction('rw', db.memories, db.media, async () => {
        await db.memories.put(memory);
        if (removedMediaId) await db.media.delete(removedMediaId);
      });
    },
    async deletePatientData(patientId) {
      await db.transaction('rw', db.memories, db.media, async () => {
        await db.memories.where('patient_id').equals(patientId).delete();
        await db.media.where('patient_id').equals(patientId).delete();
      });
    },
    async importMemories(memories) {
      await db.memories.bulkPut(memories);
    }
  };
}
