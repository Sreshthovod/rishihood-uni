/**
 * Report workflow records. They mirror the server tables in supabase/migrations/0002
 * (metric_snapshots, reports, report_versions, report_claims, claim_reviews).
 *
 * The layers stay separate:
 *   EvidenceSnapshot  facts calculated by trusted code, frozen when the report is requested
 *   ReportVersion     wording written by a drafter (rules or a language model) from those facts
 *   ClaimReview       the caregiver's verdict on each claim (append-only)
 * Caregiver confirmation is not clinical validation.
 */

import type { CaregiverInput, ReportFigures } from './caregiverInput.js';

export type EvidenceRef = { type: 'session' | 'attempt' | 'observation' | 'plan'; id: string };

export type FactKind = 'measured' | 'calculated' | 'caregiver_context' | 'limitation';
export type FactTopic = 'coverage' | 'activity' | 'change' | 'observation' | 'plan' | 'technical' | 'limitation';

export interface ReportFact {
  id: string; // F1, F2, …
  kind: FactKind;
  topic: FactTopic;
  /** Statement written by trusted code; may quote caregiver notes. */
  text: string;
  /** The same statement without free text from caregivers; the only form a language model sees. */
  model_text: string;
  /** Numbers a claim citing this fact may contain. */
  numbers: number[];
  evidence: EvidenceRef[];
}

export interface ReportOptions {
  includeObservations: boolean;
  /** Empty = all activities. */
  activityTypes: string[];
}

export interface EvidenceSnapshot {
  id: string;
  patient_id: string;
  period: { from: string; to: string };
  time_zone: string;
  formula_version: string;
  options: ReportOptions;
  facts: ReportFact[];
  counts: { sessions: number; attempts: number; observations: number; plans: number };
  created_at: string;
  content_hash: string;
}

export const SECTION_KEYS = [
  'coverage', 'activity_results', 'changes_over_time', 'caregiver_observations', 'confounders', 'limitations', 'questions'
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const SECTION_TITLES: Record<SectionKey, string> = {
  coverage: 'Data coverage',
  activity_results: 'Activity results',
  changes_over_time: 'Changes over time',
  caregiver_observations: 'Caregiver observations',
  confounders: 'Things that may have affected results',
  limitations: 'Limitations',
  questions: 'Questions to discuss with the clinician'
};

/** Same values as report_claims.kind. */
export const CLAIM_KINDS = ['measured', 'calculated', 'interpretation', 'caregiver_context', 'limitation'] as const;
export type ClaimKind = (typeof CLAIM_KINDS)[number];

export interface ReportClaim {
  id: string;
  seq: number;
  section: SectionKey;
  kind: ClaimKind;
  text: string;
  fact_ids: string[];
  evidence: EvidenceRef[];
  origin: 'drafter' | 'caregiver_correction' | 'caregiver_edit' | 'kept';
  /** The claim of the previous version this one comes from. */
  source_claim_id: string | null;
  /** Set when the caregiver disputed a measured or calculated claim; the records were not changed. */
  disputed?: boolean;
  /** Set when the caregiver could not verify this claim. */
  unverified?: boolean;
}

export interface DrafterInfo {
  kind: 'template' | 'ai_model' | 'caregiver_edit';
  model_id: string | null;
  prompt_version: string | null;
  /** Why a language model was not used, when it was requested. */
  fallback_reason?: string;
}

export interface DiffEntry {
  claim_id: string | null; // previous claim
  change: 'kept' | 'flagged' | 'removed' | 'added' | 'edited';
  before: string | null;
  after: string | null;
  rationale: string;
}

export interface ReportVersion {
  id: string;
  report_id: string;
  patient_id: string;
  version_no: number;
  created_at: string;
  drafter: DrafterInfo;
  claims: ReportClaim[];
  /** Claims a drafter wrote that failed validation (kept for audit, never shown as findings). */
  rejected: { text: string; reasons: string[] }[];
  /** Present for revised and edited versions. */
  diff: DiffEntry[] | null;
  revision_rationale: string | null;
  content_hash: string;
  approval: { by: string; at: string; content_hash: string } | null;
  /** Final versions made from the caregiver's quick check (finalizeWithCaregiverInput). */
  caregiver_input?: CaregiverInput;
  /** Key figures frozen with a final version, for the summary and the PDF. */
  figures?: ReportFigures;
}

export const VERDICTS = ['accurate', 'incorrect', 'partly_accurate', 'unable_to_verify'] as const;
export type Verdict = (typeof VERDICTS)[number];

export interface ClaimReview {
  id: string;
  claim_id: string;
  version_id: string;
  patient_id: string;
  reviewer_id: string;
  review_round: 1 | 2;
  verdict: Verdict;
  correction: string | null;
  reviewed_at: string;
}

export const REPORT_STATUSES = ['draft', 'in_review', 'revision_needed', 'approved', 'superseded', 'failed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export interface Report {
  id: string;
  patient_id: string;
  period: { from: string; to: string };
  status: ReportStatus;
  snapshot_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  failure?: string;
}

/** Everything about one report, as stored on the device. */
export interface ReportAggregate {
  report: Report;
  snapshot: EvidenceSnapshot;
  versions: ReportVersion[];
  reviews: ClaimReview[];
}
