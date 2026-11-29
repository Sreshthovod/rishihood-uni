import { ActivityLog } from '../domain/activityLog';
import { buildEvidenceSnapshot, SnapshotNote, SnapshotPlan } from '../shared/report/snapshot';
import { draftReport, DraftResult, ModelClient, ModelFact, modelFacts } from '../shared/report/modelDraft';
import { finalizeWithCaregiverInput, ReportError, startReport } from '../shared/report/workflow';
import { EvidenceSnapshot, ReportAggregate, ReportOptions } from '../shared/report/types';
import { buildReportFigures, CaregiverInput, CaregiverInputSchema, withCaregiverFacts } from '../shared/report/caregiverInput';
import { ReportRepository } from '../data/repo/reportRepository';

/**
 * Reports kept on this device. Facts are calculated here from local records; wording comes from
 * the fixed-rule drafter or, when asked and available, from the server's language model (which
 * receives coded facts only). Every action is checked against the version the caregiver saw.
 */

export interface DeviceReportDeps {
  repo: ReportRepository;
  /** Server model draft; null when this device has no cloud account. */
  requestModelDraft: ((patientId: string, period: { from: string; to: string }, facts: ModelFact[]) => Promise<{ output: unknown; model_id: string }>) | null;
  now: () => string;
}

export interface CreateReportInput {
  reportId: string;
  patientId: string;
  timeZone: string;
  from: string;
  to: string;
  options: ReportOptions;
  useModel: boolean;
  createdBy: string;
  log: ActivityLog;
  notes: SnapshotNote[];
  plans: SnapshotPlan[];
}

/** Creates (or, for an id already used, returns) a report. Never fails because of the model. */
export async function createDeviceReport(deps: DeviceReportDeps, input: CreateReportInput): Promise<ReportAggregate> {
  const existing = await deps.repo.getReport(input.reportId);
  if (existing) {
    if (existing.report.patient_id !== input.patientId) throw new ReportError('id_conflict', 'This report id is already in use.');
    return existing;
  }
  const now = deps.now();
  const snapshot = buildEvidenceSnapshot({
    reportId: input.reportId, patientId: input.patientId, timeZone: input.timeZone, from: input.from, to: input.to,
    options: input.options, log: input.log, notes: input.notes, plans: input.plans, now
  });

  const draft = await draftWith(deps, input.patientId, snapshot, input.useModel);
  const agg = startReport({ reportId: input.reportId, patientId: input.patientId, createdBy: input.createdBy, now, snapshot, draft: draft.output, drafter: draft.drafter });
  const saved = await deps.repo.saveReport(agg, null);
  if (saved === 'exists') return (await deps.repo.getReport(input.reportId))!;
  return agg;
}

/**
 * Wording for a snapshot: the server's language model when asked and available (it receives the
 * facts' coded wording only, never caregiver free text), otherwise the fixed rules.
 */
async function draftWith(deps: DeviceReportDeps, patientId: string, snapshot: EvidenceSnapshot, useModel: boolean): Promise<DraftResult> {
  // The server builds the prompt from the coded facts; this adapter only carries them there.
  let modelId = 'server-model';
  const request = deps.requestModelDraft;
  const model: ModelClient | null = request && {
    get modelId() { return modelId; },
    async generateJson() {
      const res = await request(patientId, snapshot.period, modelFacts(snapshot));
      modelId = res.model_id;
      return res.output;
    }
  };
  const draft = await draftReport(snapshot, model, { requested: useModel });
  if (useModel && !request) draft.drafter.fallback_reason = 'This device is not signed in to the SNEHA cloud, so the language model is not available.';
  return draft;
}

/**
 * The final report from the caregiver's quick check: drafted again from the frozen facts plus the
 * ticked items, checked, confirmed by the caregiver, with the key figures frozen alongside.
 */
export async function finalizeDeviceReport(deps: DeviceReportDeps, params: {
  reportId: string; baseUpdatedAt: string; input: CaregiverInput; useModel: boolean; log: ActivityLog;
}): Promise<ReportAggregate> {
  const agg = await deps.repo.getReport(params.reportId);
  if (!agg) throw new ReportError('not_found', 'This report no longer exists on this device.');
  const parsed = CaregiverInputSchema.safeParse(params.input);
  if (!parsed.success) throw new ReportError('input_invalid', parsed.error.issues[0]?.message ?? 'The answers could not be read.');
  const draft = await draftWith(deps, agg.report.patient_id, withCaregiverFacts(agg.snapshot, parsed.data), params.useModel);
  const figures = buildReportFigures(params.log, agg.snapshot);
  return applyReportAction(deps, params.reportId, params.baseUpdatedAt, (current, now) =>
    finalizeWithCaregiverInput(current, { input: parsed.data, draft: draft.output, drafter: draft.drafter, figures, now }));
}

/** Applies one workflow step to the stored report, if nobody changed it since `baseUpdatedAt`. */
export async function applyReportAction(
  deps: DeviceReportDeps, reportId: string, baseUpdatedAt: string, step: (agg: ReportAggregate, now: string) => ReportAggregate
): Promise<ReportAggregate> {
  const agg = await deps.repo.getReport(reportId);
  if (!agg) throw new ReportError('not_found', 'This report no longer exists on this device.');
  if (agg.report.updated_at !== baseUpdatedAt) throw new ReportError('version_conflict', 'This report was changed in another window. It has been reloaded.');
  // Keep timestamps strictly increasing, so two quick actions never share a base.
  const now = deps.now() > agg.report.updated_at ? deps.now() : new Date(Date.parse(agg.report.updated_at) + 1).toISOString();
  const next = step(agg, now);
  const saved = await deps.repo.saveReport(next, baseUpdatedAt);
  if (saved !== 'saved') throw new ReportError('version_conflict', 'This report was changed in another window. It has been reloaded.');
  return next;
}
