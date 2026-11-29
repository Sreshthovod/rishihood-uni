import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SnehaDB } from './db';
import { convertEmbeddedFamilyPhotos, dataUrlToBlob, migrateMemoryBank } from './memoryMigration';
import { createDexieMemoryRepository } from './memoryRepository';
import { StorageLike } from './localMigration';
import { createMemory } from '../../domain/memoryBank';

let db: SnehaDB;
let n = 0;
beforeEach(() => { db = new SnehaDB(`mem-${++n}`); });
afterEach(async () => { await db.delete(); });

const PNG = 'data:image/png;base64,' + btoa('synthetic-image-bytes');
const storageOf = (data: Record<string, unknown>): StorageLike => {
  const entries = Object.entries(data).map(([k, v]) => [k, JSON.stringify(v)] as const);
  return { length: entries.length, key: i => entries[i]?.[0] ?? null, getItem: k => entries.find(e => e[0] === k)?.[1] ?? null };
};

const legacy = storageOf({
  sneha_app_patient_profile: { id: 'p1', primaryLanguage: 'as' },
  sneha_app_sneha_personal_memories_v2: [
    { memory_id: 'pm-photo', media_type: 'photo', title: 'Synthetic family lunch', category: 'family', media_url: PNG, created_at: '2026-08-12' },
    { memory_id: 'pm-stock', media_type: 'photo', title: 'Placeholder photo', category: 'favourite_place', media_url: 'https://images.unsplash.com/x' },
    { memory_id: 'pm-empty', title: '   ' }
  ],
  sneha_app_memories: [
    { id: 'mi-voice', type: 'place', title: 'Mentioned the river', extractedVia: 'voice_conversation' },
    { id: 'mi-care', type: 'nostalgia', title: 'Childhood story', extractedVia: 'caregiver' }
  ]
});

describe('Memory Bank migration', () => {
  it('merges both legacy lists with the right provenance and states', async () => {
    const result = await migrateMemoryBank(db, legacy, () => new Date('2026-10-22T00:00:00.000Z'));
    expect(result).toEqual({ ran: true, migrated: 4 });
    const byId = Object.fromEntries((await db.memories.toArray()).map(m => [m.id, m]));
    expect(byId['pm-photo']).toMatchObject({ patient_id: 'p1', type: 'person', source: 'caregiver', confirmation_state: 'caregiver_confirmed', language: 'as', created_at: '2026-08-12T00:00:00.000Z' });
    expect(byId['mi-voice']).toMatchObject({ source: 'patient_conversation', confirmation_state: 'unverified' });
    expect(byId['mi-care']).toMatchObject({ type: 'story', confirmation_state: 'caregiver_confirmed' });
    expect(byId['pm-empty']).toBeUndefined();
  });

  it('stores embedded photos as media and drops linked placeholder images', async () => {
    await migrateMemoryBank(db, legacy);
    const photo = await db.memories.get('pm-photo');
    const stock = await db.memories.get('pm-stock');
    expect(photo?.media_id).toBe('legacy-media-pm-photo');
    expect(stock?.media_id).toBeNull();
    const media = await db.media.get('legacy-media-pm-photo');
    expect(media).toMatchObject({ patient_id: 'p1', mime_type: 'image/png', consent: null });
    expect(media?.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('backs up first and runs only once', async () => {
    await migrateMemoryBank(db, legacy);
    expect(await migrateMemoryBank(db, legacy)).toEqual({ ran: false, migrated: 0 });
    const backups = await db.backups.toArray();
    expect(backups.map(b => b.reason)).toEqual(['before-memory-bank-migration']);
    expect(Object.keys(backups[0].data)).toContain('sneha_app_memories');
  });
});

describe('embedded family photos', () => {
  it('moves data: photos into media once and leaves other members alone', async () => {
    const members = [
      { id: 'f1', name: 'A', relation: 'Son', photoUrl: PNG },
      { id: 'f2', name: 'B', relation: 'Daughter', photoUrl: '' }
    ];
    const updated = await convertEmbeddedFamilyPhotos(db, 'p1', members);
    expect(updated).toEqual([
      { id: 'f1', name: 'A', relation: 'Son', photoUrl: '', photoMediaId: 'family-photo-f1' },
      members[1]
    ]);
    expect(await db.media.count()).toBe(1);
    expect(await convertEmbeddedFamilyPhotos(db, 'p1', updated!)).toBeNull();
  });

  it('rejects data URLs that are not images', () => {
    expect(dataUrlToBlob('data:text/html;base64,PGgxPg==')).toBeNull();
    expect(dataUrlToBlob('https://example.test/x.png')).toBeNull();
  });
});

describe('memory repository', () => {
  it('replaces a photo and deletes the old file in one step, and erases a patient', async () => {
    const repo = createDexieMemoryRepository(db);
    const blob = new Blob([new Uint8Array([1])], { type: 'image/png' });
    const media = (id: string, patient = 'p1') => ({ id, patient_id: patient, blob, mime_type: 'image/png', byte_size: 1, sha256: null, created_at: 't', consent: null });
    await repo.saveMedia(media('old'));
    const memory = createMemory({ type: 'place', title: 'Synthetic', language: 'en', media_id: 'new' }, { id: 'm', patientId: 'p1', actor: 'a', now: 't' });
    await repo.saveMedia(media('new'));
    await repo.saveMemoryReplacingMedia(memory, 'old');
    expect(await repo.getMedia('old')).toBeUndefined();
    expect(await repo.getMedia('new')).toBeDefined();

    await repo.saveMedia(media('other', 'p2'));
    await repo.deletePatientData('p1');
    expect(await repo.loadMemories()).toHaveLength(0);
    expect(await db.media.count()).toBe(1);
  });
});

describe('concurrent start-up (React StrictMode runs effects twice)', () => {
  it('runs each migration once even when started twice at the same moment', async () => {
    const { migrateLocalStorage } = await import('./localMigration');
    const fixedNow = () => new Date('2026-10-22T00:00:00.000Z');
    const results = await Promise.all([
      migrateMemoryBank(db, legacy, fixedNow), migrateMemoryBank(db, legacy, fixedNow),
      migrateLocalStorage(db, legacy, fixedNow), migrateLocalStorage(db, legacy, fixedNow)
    ]);
    expect(results.filter(r => r.ran)).toHaveLength(2);
    const reasons = (await db.backups.toArray()).map(b => b.reason).sort();
    expect(reasons).toEqual(['before-indexeddb-migration', 'before-memory-bank-migration']);
    expect(await db.memories.count()).toBe(4);
  });
});
