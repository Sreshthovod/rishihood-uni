/**
 * Content a caregiver (or the patient, with help) reported as wrong or upsetting.
 * An active exclusion removes the item from that patient's activities immediately.
 * Mirrors the server table `content_exclusions`.
 */

export const EXCLUSION_REASONS = ['incorrect', 'offensive', 'distressing', 'not_relevant', 'other'] as const;
export type ExclusionReason = (typeof EXCLUSION_REASONS)[number];

export const EXCLUSION_REASON_LABELS: Record<ExclusionReason, string> = {
  incorrect: 'Incorrect',
  offensive: 'Offensive',
  distressing: 'Upsetting',
  not_relevant: 'Not relevant',
  other: 'Other'
};

export interface ContentExclusion {
  id: string;
  patient_id: string;
  /** e.g. "object:obj-ne-tea-cup", "story:story-ne-bihu", "pattern:seq-num-easy" */
  content_ref: string;
  reason: ExclusionReason;
  note: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export const contentRef = {
  object: (id: string) => `object:${id}`,
  story: (id: string) => `story:${id}`,
  pattern: (id: string) => `pattern:${id}`
};

export function excludedRefs(list: ContentExclusion[], patientId: string): Set<string> {
  return new Set(list.filter(e => e.active && e.patient_id === patientId).map(e => e.content_ref));
}

export function allowedItems<T>(items: readonly T[], refOf: (item: T) => string, excluded: Set<string>): T[] {
  return items.filter(item => !excluded.has(refOf(item)));
}

/** Adds an exclusion, or re-activates an existing one for the same item. Reporting twice changes nothing. */
export function addExclusion(
  list: ContentExclusion[],
  input: { id: string; patientId: string; ref: string; reason: ExclusionReason; note?: string | null; now: string }
): ContentExclusion[] {
  const existing = list.find(e => e.patient_id === input.patientId && e.content_ref === input.ref);
  if (existing?.active) return list;
  if (existing) {
    return list.map(e => (e === existing ? { ...e, active: true, reason: input.reason, note: input.note ?? null, updated_at: input.now } : e));
  }
  return [...list, {
    id: input.id,
    patient_id: input.patientId,
    content_ref: input.ref,
    reason: input.reason,
    note: input.note ?? null,
    active: true,
    created_at: input.now,
    updated_at: input.now
  }];
}

export function setExclusionActive(list: ContentExclusion[], id: string, active: boolean, now: string): ContentExclusion[] {
  return list.map(e => (e.id === id && e.active !== active ? { ...e, active, updated_at: now } : e));
}
