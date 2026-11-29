import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SnehaDB } from '../data/repo/db';
import { createDexieReportRepository } from '../data/repo/reportRepository';
import { applyReportAction, createDeviceReport, CreateReportInput, DeviceReportDeps } from './reportService';
import { currentVersion, recordReview, ReportError } from '../shared/report/workflow';
import { buildSyntheticJourney, JOURNEY_PATIENT_ID } from '../fixtures/journey';

let db: SnehaDB;
let n = 0;
let clock = 0;
beforeEach(() => { db = new SnehaDB(`report-test-${++n}`); clock = 0; });
afterEach(async () => { await db.delete(); });

const deps = (over: Partial<DeviceReportDeps> = {}): DeviceReportDeps => ({
  repo: createDexieReportRepository(db), requestModelDraft: null,
  now: () => new Date(Date.UTC(2026, 9, 25, 6, 0, ++clock)).toISOString(), ...over
});

const input = (over: Partial<CreateReportInput> = {}): CreateReportInput => ({
  reportId: 'report-1', patientId: JOURNEY_PATIENT_ID, timeZone: 'Asia/Kolkata', from: '2026-10-15', to: '2026-10-25',
  options: { includeObservations: true, activityTypes: [] }, useModel: false, createdBy: 'caregiver-1',
  log: buildSyntheticJourney().log, notes: [], plans: [], ...over
});

describe('device reports', () => {
  it('creates a report from local records, and a repeated request returns the same report', async () => {
    const d = deps();
    const a = await createDeviceReport(d, input());
    const b = await createDeviceReport(d, input());
    expect(b).toEqual(a);
    expect(a.snapshot.counts.sessions).toBe(5);
    expect(await d.repo.listReports(JOURNEY_PATIENT_ID)).toHaveLength(1);
    await expect(createDeviceReport(d, input({ patientId: 'someone-else' }))).rejects.toThrow(ReportError);
  });

  it('uses the server model when available and falls back with a reason when it fails or is absent', async () => {
    const sent: unknown[] = [];
    const ok = await createDeviceReport(deps({
      requestModelDraft: async (_p, _period, facts) => {
        sent.push(facts);
        return { output: { sections: [{ key: 'coverage', claims: [{ text: 'Sessions were recorded.', kind: 'measured', fact_ids: ['F1'] }] }] }, model_id: 'gemini-x' };
      }
    }), input({ useModel: true }));
    expect(ok.versions[0].drafter).toMatchObject({ kind: 'ai_model', model_id: 'gemini-x' });
    expect(JSON.stringify(sent)).not.toMatch(/"evidence"|session_id|s-\d/);

    const failing = await createDeviceReport(deps({ requestModelDraft: async () => { throw new Error('network'); } }), input({ reportId: 'report-2', useModel: true }));
    expect(failing.versions[0].drafter).toMatchObject({ kind: 'template', fallback_reason: expect.stringContaining('network') });
    const offline = await createDeviceReport(deps(), input({ reportId: 'report-3', useModel: true }));
    expect(offline.versions[0].drafter.fallback_reason).toMatch(/not signed in/);
  });

  it('refuses an action based on an outdated copy (double click, second window) and keeps saved reviews', async () => {
    const d = deps();
    const agg = await createDeviceReport(d, input());
    const claim = currentVersion(agg)!.claims[0];
    const step = (a: typeof agg, now: string) => recordReview(a, { claimId: claim.id, verdict: 'accurate', reviewerId: 'caregiver-1', now });
    const first = await applyReportAction(d, agg.report.id, agg.report.updated_at, step);
    await expect(applyReportAction(d, agg.report.id, agg.report.updated_at, step)).rejects.toThrow(/changed in another window/);
    const stored = await d.repo.getReport(agg.report.id);
    expect(stored!.reviews).toHaveLength(1);
    expect(stored!.report.updated_at).toBe(first.report.updated_at);
  });
});
