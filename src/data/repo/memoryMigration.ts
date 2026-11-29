import { MemoryRecord, MemoryType } from '../../domain/memoryBank';
import { FamilyMember } from '../../types/sneha';
import { MediaRow, SnehaDB } from './db';
import { snapshotLocalStorage, StorageLike } from './localMigration';

const MIGRATION_KEY = 'migration.memoryBank.v1';
const LEGACY_MEMORY_ITEMS_KEY = 'sneha_app_memories';
const LEGACY_PERSONAL_MEMORIES_KEY = 'sneha_app_sneha_personal_memories_v2';
const PROFILE_KEY = 'sneha_app_patient_profile';

interface LegacyPersonalMemory {
  memory_id: string; patient_id?: string; media_type?: string; title?: string; category?: string;
  media_url?: string; description?: string; person_name?: string; relationship?: string; tags?: string[]; created_at?: string;
}
interface LegacyMemoryItem {
  id: string; type?: string; title?: string; description?: string; tags?: string[]; timestamp?: string; extractedVia?: string;
}

const CATEGORY_TO_TYPE: Record<string, MemoryType> = {
  family: 'person', favourite_place: 'place', festival: 'event', food: 'food', music: 'music',
  routine: 'routine', nostalgia: 'story', hobby: 'hobby'
};
const ITEM_TYPE_TO_TYPE: Record<string, MemoryType> = {
  person: 'person', place: 'place', event: 'event', food: 'food', music: 'music', routine: 'routine', nostalgia: 'story', health: 'other'
};

const parse = <T>(raw: string | undefined, fallback: T): T => {
  if (!raw) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
};

const toIso = (date: string | undefined, fallback: string) => {
  const t = date ? Date.parse(date) : NaN;
  return Number.isNaN(t) ? fallback : new Date(t).toISOString();
};

/** Decodes a data: URL into a Blob. Returns null for anything that is not an image of acceptable size. */
export function dataUrlToBlob(url: string): Blob | null {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.*)$/i.exec(url);
  if (!match) return null;
  const bytes = Uint8Array.from(atob(match[2]), c => c.charCodeAt(0));
  if (bytes.length === 0 || bytes.length > 10 * 1024 * 1024) return null;
  return new Blob([bytes], { type: match[1].toLowerCase() });
}

export async function sha256Hex(blob: Blob): Promise<string | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null; // unavailable on insecure (http LAN) origins
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

async function mediaFromDataUrl(id: string, patientId: string, url: string, now: string): Promise<MediaRow | null> {
  const blob = dataUrlToBlob(url);
  if (!blob) return null;
  return { id, patient_id: patientId, blob, mime_type: blob.type, byte_size: blob.size, sha256: await sha256Hex(blob), created_at: now, consent: null };
}

const base = (patientId: string, now: string) => ({
  patient_id: patientId, tags: [] as string[], language: 'en', media_id: null, person_name: null, relationship: null,
  event_date: null, excluded: false, exclusion_reason: null, review_due: null, created_by: 'migrated from an earlier version',
  state_changed_by: null, state_changed_at: null, version: 1, deleted_at: null, updated_at: now
});

/**
 * One-time move of the two legacy memory lists into the Memory Bank, after a backup.
 * - Caregiver-entered items stay confirmed; items heard in conversation or games become unverified.
 * - Embedded (data:) photos become stored media. Linked internet images are dropped: they were
 *   placeholders, not the patient's photos.
 * Idempotent: ids are reused, and a flag stops a second run.
 */
export async function migrateMemoryBank(db: SnehaDB, storage: StorageLike, now: () => Date = () => new Date()): Promise<{ ran: boolean; migrated: number }> {
  if (await db.meta.get(MIGRATION_KEY)) return { ran: false, migrated: 0 };
  const at = now().toISOString();
  const snapshot = snapshotLocalStorage(storage);
  const profile = parse<{ id?: string; primaryLanguage?: string } | null>(snapshot[PROFILE_KEY], null);
  const patientId = profile?.id ?? null;
  const language = profile?.primaryLanguage ?? 'en';

  const records: MemoryRecord[] = [];
  const media: MediaRow[] = [];

  for (const pm of parse<LegacyPersonalMemory[]>(snapshot[LEGACY_PERSONAL_MEMORIES_KEY], [])) {
    const owner = patientId ?? pm.patient_id;
    if (!owner || !pm.title?.trim()) continue;
    let mediaId: string | null = null;
    if (pm.media_type === 'photo' && pm.media_url?.startsWith('data:')) {
      const row = await mediaFromDataUrl(`legacy-media-${pm.memory_id}`, owner, pm.media_url, at);
      if (row) { media.push(row); mediaId = row.id; }
    }
    const created = toIso(pm.created_at, at);
    records.push({
      ...base(owner, at), id: pm.memory_id, language,
      type: CATEGORY_TO_TYPE[pm.category ?? ''] ?? 'other',
      title: pm.title.trim().slice(0, 200), description: (pm.description ?? '').slice(0, 4000),
      tags: (pm.tags ?? []).slice(0, 30), media_id: mediaId,
      person_name: pm.person_name ?? null, relationship: pm.relationship ?? null,
      source: 'caregiver', confirmation_state: 'caregiver_confirmed', created_at: created
    });
  }

  if (patientId) {
    for (const item of parse<LegacyMemoryItem[]>(snapshot[LEGACY_MEMORY_ITEMS_KEY], [])) {
      if (!item.title?.trim()) continue;
      const fromCaregiver = item.extractedVia === 'caregiver' || item.extractedVia === 'profile';
      records.push({
        ...base(patientId, at), id: item.id, language,
        type: ITEM_TYPE_TO_TYPE[item.type ?? ''] ?? 'other',
        title: item.title.trim().slice(0, 200), description: (item.description ?? '').slice(0, 4000),
        tags: (item.tags ?? []).slice(0, 30),
        source: fromCaregiver ? 'caregiver' : 'patient_conversation',
        confirmation_state: fromCaregiver ? 'caregiver_confirmed' : 'unverified',
        created_at: toIso(item.timestamp, at)
      });
    }
  }

  // Re-checked inside the transaction: start-up can run twice concurrently (React StrictMode),
  // and IndexedDB serialises these transactions, so only the first one writes.
  const ran = await db.transaction('rw', [db.backups, db.memories, db.media, db.meta], async () => {
    if (await db.meta.get(MIGRATION_KEY)) return false;
    await db.backups.put({ id: `backup-memory-bank-${at}`, created_at: at, reason: 'before-memory-bank-migration', data: snapshot });
    await db.media.bulkPut(media);
    await db.memories.bulkPut(records);
    await db.meta.put({ key: MIGRATION_KEY, value: { at, migrated: records.length } });
    return true;
  });
  return ran ? { ran: true, migrated: records.length } : { ran: false, migrated: 0 };
}

/**
 * Moves embedded (data:) family photos into stored media. Safe to run on every start:
 * it does nothing once no embedded photos remain. Returns the updated list, or null if unchanged.
 */
export async function convertEmbeddedFamilyPhotos(
  db: SnehaDB, patientId: string, members: FamilyMember[], now: () => Date = () => new Date()
): Promise<FamilyMember[] | null> {
  if (!members.some(m => m.photoUrl?.startsWith('data:'))) return null;
  const at = now().toISOString();
  const updated: FamilyMember[] = [];
  for (const m of members) {
    if (!m.photoUrl?.startsWith('data:')) { updated.push(m); continue; }
    const row = await mediaFromDataUrl(`family-photo-${m.id}`, patientId, m.photoUrl, at);
    if (row) await db.media.put(row);
    updated.push({ ...m, photoUrl: '', photoMediaId: row ? row.id : undefined });
  }
  return updated;
}
