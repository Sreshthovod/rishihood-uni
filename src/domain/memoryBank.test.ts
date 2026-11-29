import { describe, it, expect } from 'vitest';
import {
  createMemory, deleteMemory, editMemory, MemoryValidationError, needsReview, setMemoryExcluded,
  setMemoryState, usableForActivities, validateUpload, MAX_UPLOAD_BYTES
} from './memoryBank';

const T1 = '2026-10-22T05:00:00.000Z';
const T2 = '2026-10-22T06:00:00.000Z';
const ctx = (id: string, source?: 'caregiver' | 'patient_conversation') => ({ id, patientId: 'p1', actor: 'Caregiver (synthetic)', now: T1, source });
const input = { type: 'place' as const, title: '  Synthetic tea garden  ', language: 'as', tags: ['garden', 'garden', ' '] };

describe('creating memories', () => {
  it('confirms caregiver-entered memories and records who and when', () => {
    const m = createMemory(input, ctx('m1'));
    expect(m).toMatchObject({
      title: 'Synthetic tea garden', tags: ['garden'], confirmation_state: 'caregiver_confirmed',
      state_changed_by: 'Caregiver (synthetic)', state_changed_at: T1, version: 1, deleted_at: null
    });
  });

  it('keeps memories heard in conversation unverified and out of activities', () => {
    const m = createMemory(input, ctx('m2', 'patient_conversation'));
    expect(m.confirmation_state).toBe('unverified');
    expect(usableForActivities([m], 'p1')).toHaveLength(0);
  });

  it('rejects an empty title and malformed dates', () => {
    expect(() => createMemory({ ...input, title: '  ' }, ctx('x'))).toThrow(MemoryValidationError);
    expect(() => createMemory({ ...input, event_date: '22/10/2026' }, ctx('x'))).toThrow(/full date/);
  });
});

describe('confirmation states', () => {
  it('follows the allowed transitions only', () => {
    const suggested = createMemory(input, ctx('m', 'patient_conversation'));
    const confirmed = setMemoryState(suggested, 'caregiver_confirmed', { actor: 'A', now: T2 });
    expect(confirmed).toMatchObject({ confirmation_state: 'caregiver_confirmed', version: 2, state_changed_by: 'A' });
    const outdated = setMemoryState(confirmed, 'outdated', { actor: 'A', now: T2 });
    expect(() => setMemoryState(outdated, 'unverified', { actor: 'A', now: T2 })).toThrow(MemoryValidationError);
    expect(setMemoryState(outdated, 'caregiver_confirmed', { actor: 'A', now: T2 }).confirmation_state).toBe('caregiver_confirmed');
  });

  it('marks a fixed suggestion as corrected but leaves an edited confirmed memory confirmed', () => {
    const suggested = createMemory(input, ctx('m', 'patient_conversation'));
    expect(editMemory(suggested, { ...input, title: 'Tea garden in Jorhat (synthetic)' }, { actor: 'A', now: T2 }).confirmation_state).toBe('corrected');
    const confirmed = createMemory(input, ctx('n'));
    expect(editMemory(confirmed, { ...input, description: 'More detail' }, { actor: 'A', now: T2 }).confirmation_state).toBe('caregiver_confirmed');
  });
});

describe('content to avoid and deletion', () => {
  it('requires a reason to exclude and removes excluded memories from activities', () => {
    const m = createMemory(input, ctx('m'));
    expect(() => setMemoryExcluded(m, true, ' ', T2)).toThrow(/why/);
    const excluded = setMemoryExcluded(m, true, 'Upsetting since the move', T2);
    expect(usableForActivities([excluded], 'p1')).toHaveLength(0);
    expect(setMemoryExcluded(excluded, false, null, T2).exclusion_reason).toBeNull();
  });

  it('erases personal content on delete but keeps a tombstone for sync', () => {
    const m = createMemory({ ...input, person_name: 'Synthetic Person', media_id: 'media-1', description: 'Private detail' }, ctx('m'));
    const gone = deleteMemory(m, T2);
    expect(gone).toMatchObject({ id: 'm', patient_id: 'p1', deleted_at: T2, version: 2, media_id: null, person_name: null, description: '' });
    expect(JSON.stringify(gone)).not.toContain('Private detail');
    expect(usableForActivities([gone], 'p1')).toHaveLength(0);
    expect(() => editMemory(gone, input, { actor: 'A', now: T2 })).toThrow(/deleted/);
  });

  it('lists suggestions and memories due for review', () => {
    const suggestion = createMemory(input, ctx('s', 'patient_conversation'));
    const due = createMemory({ ...input, review_due: '2026-10-01' }, ctx('d'));
    const notDue = createMemory({ ...input, review_due: '2027-01-01' }, ctx('n'));
    expect(needsReview([suggestion, due, notDue], 'p1', '2026-10-22').map(m => m.id)).toEqual(['s', 'd']);
  });

  it('only uses memories of the given patient', () => {
    expect(usableForActivities([createMemory(input, ctx('m'))], 'p2')).toHaveLength(0);
  });
});

describe('upload validation', () => {
  it('accepts common photo types up to 10 MB', () => {
    expect(validateUpload({ type: 'image/jpeg', size: 1000 })).toBeNull();
    expect(validateUpload({ type: 'image/webp', size: MAX_UPLOAD_BYTES })).toBeNull();
  });

  it('rejects other types, empty and oversized files', () => {
    expect(validateUpload({ type: 'image/gif', size: 1000 })).toMatch(/JPEG/);
    expect(validateUpload({ type: 'application/pdf', size: 1000 })).toMatch(/JPEG/);
    expect(validateUpload({ type: 'image/png', size: 0 })).toMatch(/empty/);
    expect(validateUpload({ type: 'image/png', size: MAX_UPLOAD_BYTES + 1 })).toMatch(/10 MB/);
  });
});
