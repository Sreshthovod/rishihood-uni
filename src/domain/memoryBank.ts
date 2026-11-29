/**
 * Memory Bank: personal memories entered by caregivers (or suggested from conversation).
 * Matches the server `memories` table (src/shared/schemas.ts MemorySchema) plus local
 * provenance fields. Activities may only use confirmed memories (see usableForActivities).
 */

export const MEMORY_TYPES = ['person', 'place', 'event', 'food', 'music', 'routine', 'object', 'story', 'hobby', 'other'] as const;
export type MemoryType = (typeof MEMORY_TYPES)[number];

export type MemoryState = 'unverified' | 'caregiver_confirmed' | 'outdated' | 'corrected';
export type MemorySource = 'caregiver' | 'patient_conversation' | 'imported';

export const MEMORY_STATE_LABELS: Record<MemoryState, string> = {
  unverified: 'Not yet confirmed',
  caregiver_confirmed: 'Confirmed',
  outdated: 'Outdated',
  corrected: 'Corrected'
};

export interface MemoryRecord {
  id: string;
  patient_id: string;
  type: MemoryType;
  title: string;
  description: string;
  tags: string[];
  language: string;
  media_id: string | null;
  person_name: string | null;
  relationship: string | null;
  /** For events: when it happened (YYYY-MM-DD), if known. */
  event_date: string | null;
  source: MemorySource;
  confirmation_state: MemoryState;
  excluded: boolean;
  exclusion_reason: string | null;
  review_due: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  state_changed_by: string | null;
  state_changed_at: string | null;
  version: number;
  deleted_at: string | null;
}

export interface MemoryInput {
  type: MemoryType;
  title: string;
  description?: string;
  tags?: string[];
  language: string;
  media_id?: string | null;
  person_name?: string | null;
  relationship?: string | null;
  event_date?: string | null;
  review_due?: string | null;
}

export class MemoryValidationError extends Error {}

const clean = (s: string | null | undefined, max: number) => {
  const v = (s ?? '').trim();
  return v.length > max ? v.slice(0, max) : v;
};

function validated(input: MemoryInput) {
  const title = clean(input.title, 200);
  if (!title) throw new MemoryValidationError('Give the memory a short title.');
  if (!MEMORY_TYPES.includes(input.type)) throw new MemoryValidationError('Choose what kind of memory this is.');
  for (const [field, value] of [['event_date', input.event_date], ['review_due', input.review_due]] as const) {
    if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new MemoryValidationError(`Use a full date for ${field === 'event_date' ? 'the event' : 'the review date'}.`);
  }
  return {
    type: input.type,
    title,
    description: clean(input.description, 4000),
    tags: [...new Set((input.tags ?? []).map(t => clean(t, 60)).filter(Boolean))].slice(0, 30),
    language: input.language,
    media_id: input.media_id ?? null,
    person_name: clean(input.person_name, 200) || null,
    relationship: clean(input.relationship, 100) || null,
    event_date: input.event_date || null,
    review_due: input.review_due || null
  };
}

/** Caregiver-entered memories are confirmed; memories heard in conversation start unverified. */
export function createMemory(
  input: MemoryInput,
  ctx: { id: string; patientId: string; actor: string; now: string; source?: MemorySource }
): MemoryRecord {
  const source = ctx.source ?? 'caregiver';
  const confirmed = source === 'caregiver';
  return {
    id: ctx.id,
    patient_id: ctx.patientId,
    ...validated(input),
    source,
    confirmation_state: confirmed ? 'caregiver_confirmed' : 'unverified',
    excluded: false,
    exclusion_reason: null,
    created_by: ctx.actor,
    created_at: ctx.now,
    updated_at: ctx.now,
    state_changed_by: confirmed ? ctx.actor : null,
    state_changed_at: confirmed ? ctx.now : null,
    version: 1,
    deleted_at: null
  };
}

const bump = (m: MemoryRecord, now: string, changes: Partial<MemoryRecord>): MemoryRecord =>
  ({ ...m, ...changes, updated_at: now, version: m.version + 1 });

function assertLive(m: MemoryRecord) {
  if (m.deleted_at) throw new MemoryValidationError('This memory has been deleted.');
}

/**
 * Caregiver edit. Fixing an unverified or outdated memory makes it "corrected";
 * editing an already-confirmed memory keeps its state.
 */
export function editMemory(m: MemoryRecord, input: MemoryInput, ctx: { actor: string; now: string }): MemoryRecord {
  assertLive(m);
  const needsCorrection = m.confirmation_state === 'unverified' || m.confirmation_state === 'outdated';
  return bump(m, ctx.now, {
    ...validated(input),
    ...(needsCorrection ? { confirmation_state: 'corrected' as const, state_changed_by: ctx.actor, state_changed_at: ctx.now } : {})
  });
}

const ALLOWED: Record<MemoryState, MemoryState[]> = {
  unverified: ['caregiver_confirmed'],
  caregiver_confirmed: ['outdated'],
  corrected: ['outdated'],
  outdated: ['caregiver_confirmed']
};

export function setMemoryState(m: MemoryRecord, next: MemoryState, ctx: { actor: string; now: string }): MemoryRecord {
  assertLive(m);
  if (next === m.confirmation_state) return m;
  if (!ALLOWED[m.confirmation_state].includes(next)) {
    throw new MemoryValidationError(`A memory that is "${MEMORY_STATE_LABELS[m.confirmation_state]}" cannot become "${MEMORY_STATE_LABELS[next]}".`);
  }
  return bump(m, ctx.now, { confirmation_state: next, state_changed_by: ctx.actor, state_changed_at: ctx.now });
}

/** "Do not use in activities" (content to avoid), with a required reason. */
export function setMemoryExcluded(m: MemoryRecord, excluded: boolean, reason: string | null, now: string): MemoryRecord {
  assertLive(m);
  const why = clean(reason, 1000);
  if (excluded && !why) throw new MemoryValidationError('Say briefly why this memory should not be used.');
  return bump(m, now, { excluded, exclusion_reason: excluded ? why : null });
}

/**
 * Deletion keeps only a tombstone (id, patient, version, deleted_at) so other devices learn
 * about it; the personal content is erased. The caller must also delete the media file.
 */
export function deleteMemory(m: MemoryRecord, now: string): MemoryRecord {
  return bump(m, now, {
    title: '[deleted]',
    description: '',
    tags: [],
    media_id: null,
    person_name: null,
    relationship: null,
    event_date: null,
    exclusion_reason: null,
    deleted_at: now
  });
}

/** Memories the activities may use: live, caregiver-confirmed or corrected, not excluded, not outdated. */
export function usableForActivities(memories: readonly MemoryRecord[], patientId: string): MemoryRecord[] {
  return memories.filter(m =>
    m.patient_id === patientId &&
    !m.deleted_at &&
    !m.excluded &&
    (m.confirmation_state === 'caregiver_confirmed' || m.confirmation_state === 'corrected')
  );
}

/** Live memories that need the caregiver: unverified suggestions, or confirmed ones past their review date. */
export function needsReview(memories: readonly MemoryRecord[], patientId: string, today: string): MemoryRecord[] {
  return memories.filter(m =>
    m.patient_id === patientId && !m.deleted_at &&
    (m.confirmation_state === 'unverified' || (m.review_due !== null && m.review_due <= today && m.confirmation_state !== 'outdated'))
  );
}

// ── Media uploads ────────────────────────────────────────────────────────────

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const CONSENT_STATEMENT_V1 =
  'I am allowed to use this photo for this person\'s care in SNEHA, and the people shown would be comfortable with it being used.';

/** Returns an error message, or null if the file may be stored. */
export function validateUpload(file: { type: string; size: number }): string | null {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) return 'Use a JPEG, PNG or WebP photo.';
  if (file.size <= 0) return 'This file is empty.';
  if (file.size > MAX_UPLOAD_BYTES) return 'This photo is larger than 10 MB. Choose a smaller one.';
  return null;
}
