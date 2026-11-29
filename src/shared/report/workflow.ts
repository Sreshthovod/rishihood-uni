import { canonicalJson, sha256Hex, uuidFrom } from './hash.js';
import { bannedReasons, validateDraft } from './validate.js';
import { CaregiverInput, CaregiverInputSchema, ReportFigures, withCaregiverFacts } from './caregiverInput.js';
import {
  ClaimReview, DiffEntry, DrafterInfo, EvidenceSnapshot, Report, ReportAggregate, ReportClaim, ReportVersion, SECTION_KEYS,
  SECTION_TITLES, SectionKey, Verdict
} from './types.js';

/**
 * Report workflow as pure functions over a ReportAggregate. Every change returns a new aggregate;
 * versions are never edited (a change creates a new version), and reviews are append-only.
 *
 *   draft ──review──▶ in_review ──all reviewed──▶ (needs changes) revision_needed ──revise──▶ draft (next version)
 *                                              └▶ (no disputes)   approve ──▶ approved
 *   any version ──caregiver edit──▶ draft (next version); an earlier approval no longer applies (superseded)
 *   drafting failed ──▶ failed (saved reviews are never touched)
 */

export class ReportError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

export const REVISION_VERSION = 'revision-v1';

export function contentHashOf(claims: ReportClaim[]): string {
  return sha256Hex(canonicalJson(claims.map(c => ({
    section: c.section, kind: c.kind, text: c.text, fact_ids: c.fact_ids, evidence: c.evidence, disputed: c.disputed ?? false, unverified: c.unverified ?? false
  }))));
}

const versionId = (reportId: string, n: number) => uuidFrom(`${reportId}:version:${n}`);

function makeVersion(agg: Pick<ReportAggregate, 'report'>, n: number, now: string, drafter: DrafterInfo, claims: ReportClaim[],
  extra: Partial<Pick<ReportVersion, 'rejected' | 'diff' | 'revision_rationale'>> = {}): ReportVersion {
  const ordered = claims.map((c, seq) => ({ ...c, seq }));
  return {
    id: versionId(agg.report.id, n), report_id: agg.report.id, patient_id: agg.report.patient_id, version_no: n, created_at: now,
    drafter, claims: ordered, rejected: extra.rejected ?? [], diff: extra.diff ?? null, revision_rationale: extra.revision_rationale ?? null,
    content_hash: contentHashOf(ordered), approval: null
  };
}

/** Starts a report from a drafter's raw output. An output that fails validation marks the report failed. */
export function startReport(params: {
  reportId: string; patientId: string; createdBy: string; now: string; snapshot: EvidenceSnapshot; draft: unknown; drafter: DrafterInfo;
}): ReportAggregate {
  const report: Report = {
    id: params.reportId, patient_id: params.patientId, period: params.snapshot.period, status: 'draft', snapshot_id: params.snapshot.id,
    created_by: params.createdBy, created_at: params.now, updated_at: params.now
  };
  const agg: ReportAggregate = { report, snapshot: params.snapshot, versions: [], reviews: [] };
  const checked = validateDraft(params.draft, params.snapshot, versionId(params.reportId, 1));
  if ('error' in checked) return { ...agg, report: { ...report, status: 'failed', failure: checked.error } };
  return { ...agg, versions: [makeVersion(agg, 1, params.now, params.drafter, checked.claims, { rejected: checked.rejected })] };
}

export function currentVersion(agg: ReportAggregate): ReportVersion | null {
  return agg.versions[agg.versions.length - 1] ?? null;
}

const latestOwnReview = (agg: ReportAggregate, claimId: string): ClaimReview | null =>
  agg.reviews.filter(r => r.claim_id === claimId).sort((a, b) => b.reviewed_at.localeCompare(a.reviewed_at) || b.id.localeCompare(a.id))[0] ?? null;

/**
 * The review that counts for a claim: its own latest review, or, for a claim kept unchanged
 * from an earlier version, the "accurate" verdict it already received there.
 */
export function effectiveReview(agg: ReportAggregate, claim: ReportClaim): (ClaimReview & { carried: boolean }) | null {
  const own = latestOwnReview(agg, claim.id);
  if (own) return { ...own, carried: false };
  if (claim.origin !== 'kept' || !claim.source_claim_id) return null;
  const source = agg.versions.flatMap(v => v.claims).find(c => c.id === claim.source_claim_id);
  const prior = source ? effectiveReview(agg, source) : null;
  return prior && prior.verdict === 'accurate' ? { ...prior, carried: true } : null;
}

const needsChange = (v: Verdict) => v === 'incorrect' || v === 'partly_accurate';

export function reviewProgress(agg: ReportAggregate) {
  const v = currentVersion(agg);
  const claims = v?.claims ?? [];
  const reviews = claims.map(c => effectiveReview(agg, c));
  return {
    total: claims.length,
    reviewed: reviews.filter(Boolean).length,
    needingChange: reviews.filter(r => r && needsChange(r.verdict)).length,
    unverified: reviews.filter(r => r?.verdict === 'unable_to_verify').length
  };
}

function statusAfterReview(agg: ReportAggregate): Report['status'] {
  const p = reviewProgress(agg);
  if (p.reviewed < p.total) return p.reviewed === 0 ? 'draft' : 'in_review';
  return p.needingChange > 0 ? 'revision_needed' : 'in_review';
}

const touch = (agg: ReportAggregate, now: string, patch: Partial<Report>): ReportAggregate =>
  ({ ...agg, report: { ...agg.report, ...patch, updated_at: now } });

/** Records one verdict on a claim of the current version (append-only; the newest review counts). */
export function recordReview(agg: ReportAggregate, input: {
  claimId: string; verdict: Verdict; correction?: string | null; reviewerId: string; now: string;
}): ReportAggregate {
  if (agg.report.status === 'failed') throw new ReportError('failed_report', 'This report could not be drafted; start a new one.');
  if (agg.report.status === 'approved') throw new ReportError('already_approved', 'This version is approved. Edit a claim to start a new version.');
  const v = currentVersion(agg)!;
  if (!v.claims.some(c => c.id === input.claimId)) {
    throw new ReportError('not_current_version', 'This claim is not part of the current version.');
  }
  const correction = input.correction?.trim() || null;
  if (needsChange(input.verdict) && !correction) {
    throw new ReportError('correction_required', 'Please say what is wrong or missing.');
  }
  if (correction && correction.length > 4000) throw new ReportError('text_too_long', 'Corrections can be at most 4000 characters.');
  const review: ClaimReview = {
    id: uuidFrom(`${input.claimId}:review:${agg.reviews.length}:${input.now}`), claim_id: input.claimId, version_id: v.id,
    patient_id: agg.report.patient_id, reviewer_id: input.reviewerId, review_round: v.version_no === 1 ? 1 : 2,
    verdict: input.verdict, correction: needsChange(input.verdict) || input.verdict === 'unable_to_verify' ? correction : null,
    reviewed_at: input.now
  };
  const next = { ...agg, reviews: [...agg.reviews, review] };
  return touch(next, input.now, { status: statusAfterReview(next) });
}

const quote = (s: string) => `"${s.replace(/"/g, "'")}"`;

/**
 * Builds the next version from the caregiver's verdicts only (no new facts, no model):
 * - accurate: kept unchanged;
 * - unable to verify: kept and marked as not verified;
 * - incorrect or partly accurate, on a measured or calculated statement or a limitation: the statement stays
 *   (the records are not altered) and is marked as disputed, with the caregiver's correction added beside it;
 * - incorrect or partly accurate, on other wording: replaced by the caregiver's correction.
 */
export function reviseReport(agg: ReportAggregate, now: string): ReportAggregate {
  if (agg.report.status !== 'revision_needed') {
    throw new ReportError('nothing_to_revise', 'Revise after every claim is reviewed and at least one needs a change.');
  }
  const prev = currentVersion(agg)!;
  const claims: ReportClaim[] = [];
  const diff: DiffEntry[] = [];
  const count = { kept: 0, flagged: 0, replaced: 0 };
  const correctionClaim = (c: ReportClaim, text: string): ReportClaim => ({
    ...c, id: '', kind: 'caregiver_context', text, origin: 'caregiver_correction', source_claim_id: c.id, disputed: undefined, unverified: undefined
  });

  for (const c of prev.claims) {
    const r = effectiveReview(agg, c)!;
    const kept: ReportClaim = { ...c, origin: 'kept', source_claim_id: c.id };
    if (r.verdict === 'accurate') {
      claims.push(kept);
      diff.push({ claim_id: c.id, change: 'kept', before: c.text, after: c.text, rationale: 'Confirmed accurate by the caregiver.' });
      count.kept++;
    } else if (r.verdict === 'unable_to_verify') {
      claims.push({ ...kept, unverified: true });
      diff.push({ claim_id: c.id, change: 'flagged', before: c.text, after: c.text, rationale: 'The caregiver could not verify this; it is marked as not verified.' });
      count.flagged++;
    } else if (c.kind === 'measured' || c.kind === 'calculated' || c.kind === 'limitation') {
      const note = r.verdict === 'incorrect'
        ? `The caregiver disputes the statement above: ${quote(r.correction!)}. The stored activity records were not changed; this difference should be discussed.`
        : `The caregiver adds to the statement above: ${quote(r.correction!)}.`;
      claims.push({ ...kept, disputed: true }, correctionClaim(c, note));
      diff.push(
        { claim_id: c.id, change: 'flagged', before: c.text, after: c.text, rationale: `Marked ${r.verdict === 'incorrect' ? 'incorrect' : 'partly accurate'} by the caregiver; kept because it comes from stored records.` },
        { claim_id: null, change: 'added', before: null, after: note, rationale: "The caregiver's correction, shown next to the recorded result." }
      );
      count.flagged++;
    } else {
      const text = `Corrected by the caregiver: ${quote(r.correction!)}`;
      claims.push(correctionClaim(c, text));
      diff.push({ claim_id: c.id, change: 'edited', before: c.text, after: text, rationale: `Marked ${r.verdict === 'incorrect' ? 'incorrect' : 'partly accurate'}; replaced with the caregiver's wording.` });
      count.replaced++;
    }
  }

  const n = prev.version_no + 1;
  const id = versionId(agg.report.id, n);
  const withIds = claims.map((c, i) => ({ ...c, id: uuidFrom(`${id}:claim:${i}`) }));
  const version = makeVersion(agg, n, now, { kind: 'template', model_id: null, prompt_version: REVISION_VERSION }, withIds, {
    diff,
    revision_rationale: `Revised from version ${prev.version_no} using only the caregiver's review: ${count.kept} kept, ${count.flagged} kept with a note or flag, ${count.replaced} replaced with the caregiver's wording. No new facts were added.`
  });
  return touch({ ...agg, versions: [...agg.versions, version] }, now, { status: 'draft' });
}

/** Explicit approval of the current version once every claim is reviewed and none is disputed. */
export function approveVersion(agg: ReportAggregate, input: { versionId: string; by: string; now: string }): ReportAggregate {
  const v = currentVersion(agg);
  if (!v || v.id !== input.versionId) throw new ReportError('not_current_version', 'Only the latest version can be approved.');
  if (v.approval) throw new ReportError('already_approved', 'This version is already approved.');
  const p = reviewProgress(agg);
  if (p.reviewed < p.total) throw new ReportError('not_fully_reviewed', `Review every claim first (${p.reviewed} of ${p.total} reviewed).`);
  if (p.needingChange > 0) throw new ReportError('needs_revision', 'Some claims were marked incorrect or partly accurate; revise first.');
  if (contentHashOf(v.claims) !== v.content_hash) throw new ReportError('hash_mismatch', 'The version content does not match its fingerprint.');
  const approved = { ...v, approval: { by: input.by, at: input.now, content_hash: v.content_hash } };
  return touch({ ...agg, versions: [...agg.versions.slice(0, -1), approved] }, input.now, { status: 'approved' });
}

/** A caregiver's own wording for one claim. Always creates a new version that needs review and approval. */
export function editClaim(agg: ReportAggregate, input: { claimId: string; text: string; by: string; now: string }): ReportAggregate {
  if (agg.report.status === 'failed') throw new ReportError('failed_report', 'This report could not be drafted; start a new one.');
  const prev = currentVersion(agg)!;
  const target = prev.claims.find(c => c.id === input.claimId);
  if (!target) throw new ReportError('not_current_version', 'This claim is not part of the current version.');
  const text = input.text.trim();
  if (!text || text.length > 600) throw new ReportError('text_invalid', 'Use between 1 and 600 characters.');
  const banned = bannedReasons(text).filter(r => r !== 'causal claim');
  if (banned.length) throw new ReportError('text_invalid', `Reports cannot contain ${banned.join(' or ')}.`);
  if (text === target.text) throw new ReportError('text_unchanged', 'The wording is unchanged.');

  const n = prev.version_no + 1;
  const id = versionId(agg.report.id, n);
  const claims = prev.claims.map((c, i): ReportClaim => {
    const base = { ...c, id: uuidFrom(`${id}:claim:${i}`), source_claim_id: c.id };
    return c.id === target.id ? { ...base, text, kind: 'caregiver_context', origin: 'caregiver_edit', disputed: undefined } : { ...base, origin: 'kept' };
  });
  const version = makeVersion(agg, n, input.now, { kind: 'caregiver_edit', model_id: null, prompt_version: null }, claims, {
    diff: [{ claim_id: target.id, change: 'edited', before: target.text, after: text, rationale: 'Edited by the caregiver.' }],
    revision_rationale: `Caregiver edit of one claim in version ${prev.version_no}.${prev.approval ? ' The earlier approval no longer applies.' : ''}`
  });
  return touch({ ...agg, versions: [...agg.versions, version] }, input.now, { status: 'draft' });
}

export const FINAL_VERSION = 'caregiver-check-v1';

/**
 * The final report from the caregiver's quick check, in one step (replaces claim-by-claim review):
 * - the draft is checked against the snapshot plus the tickbox facts, exactly like any draft;
 * - every ticked item appears in its fixed wording, even if a language model left it out;
 * - "something looks wrong": measured and calculated statements stay as recorded, are marked as
 *   disputed, and the caregiver's note is quoted beside them;
 * - the caregiver's comments are quoted as written;
 * - the version is confirmed by the caregiver who submitted it (approval), and earlier versions are superseded.
 */
export function finalizeWithCaregiverInput(agg: ReportAggregate, params: {
  input: CaregiverInput; draft: unknown; drafter: DrafterInfo; figures: ReportFigures; now: string;
}): ReportAggregate {
  if (agg.report.status === 'failed') throw new ReportError('failed_report', 'This report could not be drafted; start a new one.');
  const parsed = CaregiverInputSchema.safeParse(params.input);
  if (!parsed.success) throw new ReportError('input_invalid', parsed.error.issues[0]?.message ?? 'The answers could not be read.');
  // The caregiver's own words are quoted and labelled as theirs, so they are not reworded or blocked.
  const input = parsed.data;

  const snapshot = withCaregiverFacts(agg.snapshot, input);
  const prev = currentVersion(agg);
  const n = (prev?.version_no ?? 0) + 1;
  const id = versionId(agg.report.id, n);
  const checked = validateDraft(params.draft, snapshot, id);
  if ('error' in checked) throw new ReportError('draft_invalid', checked.error);

  const claims: ReportClaim[] = checked.claims.map(c =>
    input.numbers === 'wrong' && (c.kind === 'measured' || c.kind === 'calculated') ? { ...c, disputed: true } : c);
  const extra = (text: string, origin: ReportClaim['origin'], fact_ids: string[] = []): ReportClaim => ({
    id: '', seq: 0, section: 'caregiver_observations', kind: 'caregiver_context', text, fact_ids, evidence: [], origin, source_claim_id: null
  });
  for (const f of snapshot.facts.slice(agg.snapshot.facts.length)) {
    if (!claims.some(c => c.fact_ids.includes(f.id))) claims.push(extra(f.text, 'drafter', [f.id]));
  }
  if (input.numbers === 'wrong') {
    claims.push(extra(`The caregiver said some results do not match what they see at home: ${quote(input.numbers_note!)}. The stored activity records were not changed; this difference should be discussed.`, 'caregiver_correction'));
  }
  if (input.comments) claims.push(extra(`Caregiver's comments: ${quote(input.comments)}`, 'caregiver_edit'));

  // Keep the section order of the report
  const ordered = SECTION_KEYS.flatMap(key => claims.filter(c => c.section === key)).map((c, i) => ({ ...c, id: uuidFrom(`${id}:claim:${i}`) }));
  const version = makeVersion(agg, n, params.now, params.drafter, ordered, {
    rejected: checked.rejected,
    revision_rationale: `Final report from the caregiver's check: results ${input.numbers === 'match' ? 'match what the caregiver sees at home' : 'questioned by the caregiver'}; ${input.ticks.length} item${input.ticks.length === 1 ? '' : 's'} ticked${input.comments ? '; comments added' : ''}.`
  });
  const final: ReportVersion = {
    ...version, caregiver_input: input, figures: params.figures,
    approval: { by: input.given_by, at: params.now, content_hash: version.content_hash }
  };
  return touch({ ...agg, versions: [...agg.versions, final] }, params.now, { status: 'approved' });
}

export type VersionState = 'approved' | 'superseded' | 'current' | 'previous';

export function versionState(agg: ReportAggregate, v: ReportVersion): VersionState {
  const latest = currentVersion(agg);
  if (v.approval) return latest?.id === v.id ? 'approved' : 'superseded';
  return latest?.id === v.id ? 'current' : 'previous';
}

export interface ExportDocument {
  report_id: string;
  version_id: string;
  version_no: number;
  patient_label: string;
  period: { from: string; to: string };
  time_zone: string;
  generated_at: string;
  approved_at: string;
  drafted_by: string;
  coverage: EvidenceSnapshot['counts'];
  formula_version: string;
  content_hash: string;
  sections: { key: SectionKey; title: string; claims: { text: string; kind: string; verification: string; evidence_count: number }[] }[];
  methodology: string[];
  disclaimer: string;
  figures: ReportFigures | null;
  caregiver_input: CaregiverInput | null;
}

export const REPORT_DISCLAIMER =
  'This report summarises recorded SNEHA activity results and caregiver observations. It is not a diagnosis and not a standalone diagnostic or clinical assessment instrument. Caregiver confirmation is not clinical validation.';

/**
 * The printable content of an approved version. Refuses anything else: an unapproved,
 * superseded or altered version, or a version from another report.
 */
export function exportApproved(agg: ReportAggregate, versionIdToExport: string, patientLabel: string): ExportDocument {
  const v = agg.versions.find(x => x.id === versionIdToExport);
  if (!v) throw new ReportError('version_not_found', 'This version does not belong to this report.');
  if (!v.approval) throw new ReportError('not_approved', 'Only an approved version can be exported.');
  if (versionState(agg, v) === 'superseded') throw new ReportError('superseded', 'A newer version exists; this approval no longer applies.');
  if (v.approval.content_hash !== v.content_hash || contentHashOf(v.claims) !== v.content_hash) {
    throw new ReportError('hash_mismatch', 'The approved content does not match this version.');
  }
  const verification = (c: ReportClaim) => {
    if (c.origin === 'caregiver_correction' || c.origin === 'caregiver_edit') return 'Caregiver statement';
    if (c.disputed) return 'Disputed by caregiver';
    if (v.caregiver_input) return c.kind === 'caregiver_context' ? 'Reported by caregiver' : 'Checked by caregiver';
    const r = effectiveReview(agg, c);
    if (c.unverified || r?.verdict === 'unable_to_verify') return 'Not verified';
    return 'Confirmed by caregiver';
  };
  const drafterName = (d: DrafterInfo) => (d.kind === 'ai_model' ? `language model ${d.model_id}` : d.kind === 'caregiver_edit' ? 'caregiver edits' : 'fixed rules');
  const drafted = [...new Set(agg.versions.slice(0, agg.versions.indexOf(v) + 1).map(x => drafterName(x.drafter)))].join(', ');
  return {
    report_id: agg.report.id, version_id: v.id, version_no: v.version_no, patient_label: patientLabel, period: agg.report.period,
    time_zone: agg.snapshot.time_zone, generated_at: v.created_at, approved_at: v.approval.at,
    drafted_by: drafted,
    coverage: agg.snapshot.counts, formula_version: agg.snapshot.formula_version, content_hash: v.content_hash,
    sections: SECTION_KEYS.map(key => ({
      key, title: SECTION_TITLES[key],
      claims: v.claims.filter(c => c.section === key).map(c => ({ text: c.text, kind: c.kind, verification: verification(c), evidence_count: c.evidence.length }))
    })).filter(s => s.claims.length > 0),
    methodology: [
      `Facts were calculated by SNEHA's fixed formulas (${agg.snapshot.formula_version}) from records frozen on ${agg.snapshot.created_at.slice(0, 10)}, in the patient's time zone (${agg.snapshot.time_zone}).`,
      'Rates are shown only with enough data and always with their counts; skips, speech-recognition failures, interruptions and caregiver-assisted answers never count as wrong.',
      v.caregiver_input
        ? 'Each statement was checked against those facts by SNEHA. The caregiver then checked the summary, ticked what applied during the period and confirmed this version; their own comments are quoted as written.'
        : 'Each statement was checked against those facts before review; a caregiver then reviewed every statement and approved this version.'
    ],
    figures: v.figures ?? null,
    caregiver_input: v.caregiver_input ?? null,
    disclaimer: REPORT_DISCLAIMER
  };
}
