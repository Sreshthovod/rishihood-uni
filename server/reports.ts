import { z } from 'zod';
import { CreateReportSchema, ModelDraftRequestSchema, ReportActionSchema } from '../src/shared/schemas.js';
import { buildEvidenceSnapshot, SnapshotNote } from '../src/shared/report/snapshot.js';
import { draftReport, requestModelDraft } from '../src/shared/report/modelDraft.js';
import {
  approveVersion, editClaim, exportApproved, recordReview, ReportError, reviseReport, startReport
} from '../src/shared/report/workflow.js';
import { ReportAggregate } from '../src/shared/report/types.js';
import { ActivityLog } from '../src/domain/activityLog.js';
import { ApiError, ApiRequest, ok, parse, requireMethod, withErrors } from './http.js';
import { authenticate, authorize, READERS, WRITERS } from './handlers.js';
import { Deps, StoredObservation } from './ports.js';

/**
 * Report workflow API. Records come only from the store, for a patient the caller belongs to;
 * facts are calculated here by the shared trusted code. Reviewer and approver ids always come
 * from the verified token. A report of another patient answers 404, like a missing one.
 */

const nowIso = (deps: Deps) => (deps.now ? deps.now() : new Date()).toISOString();

function shiftDay(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Current observations: corrections replace what they supersede; retractions remove it. */
export function currentObservations(rows: StoredObservation[]): SnapshotNote[] {
  const superseded = new Set(rows.filter(r => r.supersedes_id).map(r => r.supersedes_id!));
  return rows
    .filter(r => !superseded.has(r.id) && r.kind !== 'retraction')
    .map(r => ({
      id: r.id,
      observed_at: r.observed_at,
      category: r.category === 'routine_change' ? 'routine' : r.category,
      effect: r.severity === null ? null : (Math.min(r.severity, 2) as 0 | 1 | 2),
      note: r.note
    }));
}

const publicReport = (agg: ReportAggregate) => agg;

function reportError(e: unknown): never {
  if (e instanceof ReportError) throw new ApiError(409, e.code, e.message);
  throw e;
}

async function loadAuthorized(deps: Deps, id: string, userId: string, roles: typeof READERS) {
  const agg = await deps.store.getReport(id);
  if (!agg) throw new ApiError(404, 'not_found', 'Report not found');
  const role = await deps.store.getRole(agg.report.patient_id, userId);
  if (!role) throw new ApiError(404, 'not_found', 'Report not found');
  if (!roles.includes(role)) throw new ApiError(403, 'forbidden', 'Your role cannot make this change');
  return agg;
}

/** POST /api/reports — request a report. Idempotent: the same id returns the stored report. */
export const handleCreateReport = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'POST');
  const user = await authenticate(req, deps);
  const input = parse(CreateReportSchema, req.body);
  await authorize(deps, input.patient_id, user.id, WRITERS);

  const existing = await deps.store.getReport(input.id);
  if (existing) {
    if (existing.report.patient_id !== input.patient_id) throw new ApiError(409, 'id_conflict', 'This report id is already in use');
    return ok({ report: publicReport(existing), duplicate: true });
  }

  const patient = await deps.store.getPatient(input.patient_id);
  const timeZone = patient?.time_zone ?? 'Asia/Kolkata';
  // Pad by a day each side; the snapshot keeps only records on the patient's local dates.
  const records = await deps.store.getPatientRecords(input.patient_id, `${shiftDay(input.period.from, -1)}T00:00:00Z`, `${shiftDay(input.period.to, 2)}T00:00:00Z`);
  const now = nowIso(deps);
  const snapshot = buildEvidenceSnapshot({
    reportId: input.id, patientId: input.patient_id, timeZone, from: input.period.from, to: input.period.to,
    options: { includeObservations: input.options.include_observations, activityTypes: input.options.activity_types },
    log: { sessions: records.sessions, attempts: records.attempts } as ActivityLog,
    notes: currentObservations(records.observations), plans: [], now
  });
  const draft = await draftReport(snapshot, deps.model ?? null, { requested: input.use_model });
  const agg = startReport({ reportId: input.id, patientId: input.patient_id, createdBy: user.id, now, snapshot, draft: draft.output, drafter: draft.drafter });

  const saved = await deps.store.saveReport(agg, null);
  if (saved === 'exists') {
    const stored = await deps.store.getReport(input.id);
    if (!stored || stored.report.patient_id !== input.patient_id) throw new ApiError(409, 'id_conflict', 'This report id is already in use');
    return ok({ report: publicReport(stored), duplicate: true });
  }
  await deps.store.audit({
    actor_id: user.id, patient_id: input.patient_id, action: 'create', entity: 'report', entity_id: input.id,
    meta: { status: agg.report.status, drafter: draft.drafter.kind, fallback: draft.drafter.fallback_reason ?? null }
  });
  return ok({ report: publicReport((await deps.store.getReport(input.id)) ?? agg), duplicate: false }, 201);
});

/** GET /api/reports/:id */
export const handleGetReport = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'GET');
  const user = await authenticate(req, deps);
  const id = parse(z.string().uuid(), req.query.id);
  return ok({ report: publicReport(await loadAuthorized(deps, id, user.id, READERS)) });
});

/** POST /api/reports/:id/actions — review, revise, approve or edit, against the version the caller saw. */
export const handleReportAction = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'POST');
  const user = await authenticate(req, deps);
  const id = parse(z.string().uuid(), req.query.id);
  const input = parse(ReportActionSchema, req.body);
  const agg = await loadAuthorized(deps, id, user.id, WRITERS);
  if (Date.parse(agg.report.updated_at) !== Date.parse(input.base_updated_at)) { // Postgres and JS format instants differently
    throw new ApiError(409, 'version_conflict', 'This report was changed elsewhere. Reload it and try again.', { report: publicReport(agg) });
  }
  const now = nowIso(deps);
  let next: ReportAggregate;
  try {
    switch (input.action) {
      case 'review': next = recordReview(agg, { claimId: input.claim_id, verdict: input.verdict, correction: input.correction ?? null, reviewerId: user.id, now }); break;
      case 'revise': next = reviseReport(agg, now); break;
      case 'approve': next = approveVersion(agg, { versionId: input.version_id, by: user.id, now }); break;
      case 'edit': next = editClaim(agg, { claimId: input.claim_id, text: input.text, by: user.id, now }); break;
    }
  } catch (e) {
    reportError(e);
  }
  const saved = await deps.store.saveReport(next, agg.report.updated_at);
  if (saved !== 'saved') throw new ApiError(409, 'version_conflict', 'This report was changed elsewhere. Reload it and try again.');
  await deps.store.audit({ actor_id: user.id, patient_id: agg.report.patient_id, action: input.action, entity: 'report', entity_id: id, meta: { status: next.report.status } });
  // The database sets updated_at itself on every change; return the stored copy so the
  // caller's next action names the version that is really stored.
  return ok({ report: publicReport((await deps.store.getReport(id)) ?? next) });
});

/** GET /api/reports/:id/export?version_id= — printable content of an approved version only. */
export const handleExportReport = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'GET');
  const user = await authenticate(req, deps);
  const id = parse(z.string().uuid(), req.query.id);
  const versionId = parse(z.string().uuid(), req.query.version_id);
  const agg = await loadAuthorized(deps, id, user.id, READERS);
  const patient = await deps.store.getPatient(agg.report.patient_id);
  const label = patient?.profile.name?.trim() || 'Patient';
  let doc;
  try {
    doc = exportApproved(agg, versionId, label);
  } catch (e) {
    reportError(e);
  }
  await deps.store.audit({ actor_id: user.id, patient_id: agg.report.patient_id, action: 'export', entity: 'report', entity_id: id, meta: { version_id: versionId } });
  return ok({ document: doc });
});

/**
 * POST /api/reports/draft — a model draft from coded facts the device calculated (for reports kept
 * on the device). Stateless: nothing is stored, and the device validates the answer against its own
 * snapshot. 503 when no model is configured, so the device uses its fixed-rule drafter.
 */
export const handleModelDraft = (req: ApiRequest, deps: Deps) => withErrors(async () => {
  requireMethod(req, 'POST');
  const user = await authenticate(req, deps);
  const input = parse(ModelDraftRequestSchema, req.body);
  await authorize(deps, input.patient_id, user.id, WRITERS);
  if (!deps.model) throw new ApiError(503, 'model_not_configured', 'No language model is configured on the server');
  let output: unknown;
  try {
    output = await requestModelDraft(deps.model, input.facts, input.period);
  } catch (e) {
    throw new ApiError(502, 'model_failed', `The language model did not produce a draft: ${e instanceof Error ? e.message : 'error'}`);
  }
  await deps.store.audit({ actor_id: user.id, patient_id: input.patient_id, action: 'model_draft', entity: 'report', entity_id: null, meta: { model: deps.model.modelId, facts: input.facts.length } });
  return ok({ output, model_id: deps.model.modelId });
});
