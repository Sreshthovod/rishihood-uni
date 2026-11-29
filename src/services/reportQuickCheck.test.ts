import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { SnehaDB } from '../data/repo/db';
import { createDexieReportRepository } from '../data/repo/reportRepository';
import { createDeviceReport, CreateReportInput, DeviceReportDeps, finalizeDeviceReport } from './reportService';
import { currentVersion, exportApproved, finalizeWithCaregiverInput, ReportError } from '../shared/report/workflow';
import { buildReportFigures, CaregiverInput, caregiverFacts, TICK_SENTENCES, withCaregiverFacts } from '../shared/report/caregiverInput';
import { templateDraft } from '../shared/report/templateDrafter';
import { pdfFileName } from './reportPdf';
import { buildSyntheticJourney, JOURNEY_PATIENT_ID } from '../fixtures/journey';

let db: SnehaDB;
let n = 0;
let clock = 0;
beforeEach(() => { db = new SnehaDB(`quick-report-${++n}`); clock = 0; });
afterEach(async () => { await db.delete(); });

const LOG = buildSyntheticJourney().log;
const deps = (over: Partial<DeviceReportDeps> = {}): DeviceReportDeps => ({
  repo: createDexieReportRepository(db), requestModelDraft: null,
  now: () => new Date(Date.UTC(2026, 9, 25, 6, 0, ++clock)).toISOString(), ...over
});
const request = (over: Partial<CreateReportInput> = {}): CreateReportInput => ({
  reportId: 'report-1', patientId: JOURNEY_PATIENT_ID, timeZone: 'Asia/Kolkata', from: '2026-10-15', to: '2026-10-25',
  options: { includeObservations: true, activityTypes: [] }, useModel: false, createdBy: 'caregiver-1',
  log: LOG, notes: [], plans: [], ...over
});
const answers = (over: Partial<CaregiverInput> = {}): CaregiverInput => ({
  numbers: 'match', numbers_note: null, ticks: [], comments: null, given_by: 'caregiver-1', given_at: '2026-10-25T07:00:00.000Z', ...over
});
const texts = (agg: { versions: { claims: { text: string }[] }[] }) => currentVersion(agg as never)!.claims.map(c => c.text);

describe("caregiver's quick check", () => {
  it('ticked items become fixed sentences numbered after the frozen facts, without changing the snapshot', async () => {
    const agg = await createDeviceReport(deps(), request());
    const count = agg.snapshot.facts.length;
    const facts = caregiverFacts(answers({ ticks: ['poor_sleep', 'unwell'] }), count + 1);
    expect(facts.map(f => [f.id, f.text])).toEqual([
      [`F${count + 1}`, TICK_SENTENCES.unwell], [`F${count + 2}`, TICK_SENTENCES.poor_sleep]
    ]);
    const augmented = withCaregiverFacts(agg.snapshot, answers({ ticks: ['unwell'] }));
    expect(augmented.facts).toHaveLength(count + 1);
    expect(agg.snapshot.facts).toHaveLength(count);
  });

  it('makes a confirmed final report in one step: figures frozen, ticks and comments included, PDF content ready', async () => {
    const d = deps();
    const agg = await createDeviceReport(d, request());
    const comments = 'Synthetic: बाबूजी were cheerful after the festival.';
    const final = await finalizeDeviceReport(d, {
      reportId: agg.report.id, baseUpdatedAt: agg.report.updated_at, useModel: false, log: LOG,
      input: answers({ ticks: ['routine_change', 'more_help'], comments })
    });
    const v = currentVersion(final)!;
    expect(final.report.status).toBe('approved');
    expect(v.approval).toMatchObject({ by: 'caregiver-1', content_hash: v.content_hash });
    expect(v.version_no).toBe(2);
    expect(texts(final)).toEqual(expect.arrayContaining([TICK_SENTENCES.routine_change, TICK_SENTENCES.more_help, `Caregiver's comments: "${comments}"`]));
    expect(v.claims.some(c => c.disputed)).toBe(false);
    expect(v.figures).toEqual(buildReportFigures(LOG, agg.snapshot));
    expect(v.figures).toMatchObject({ sessions: { started: 5, completed: 4 }, questions: { presented: 12 }, daysPractised: 2 });

    const doc = exportApproved(final, v.id, 'Synthetic Patient');
    expect(doc.caregiver_input?.ticks).toEqual(['routine_change', 'more_help']);
    expect(doc.methodology.join(' ')).toMatch(/ticked what applied/);
    const verifications = new Set(doc.sections.flatMap(s => s.claims.map(c => c.verification)));
    expect(verifications.has('Confirmed by caregiver')).toBe(false); // nobody checked statements one by one
    expect(doc.sections.flatMap(s => s.claims.map(c => c.text))).toContain(`Caregiver's comments: "${comments}"`);
    expect(pdfFileName(doc)).toBe('SNEHA-report-Synthetic-Patient-2026-10-15-to-2026-10-25.pdf');
  });

  it('"something looks wrong": the results stay as recorded, are marked as questioned, and the note is quoted', async () => {
    const d = deps();
    const agg = await createDeviceReport(d, request());
    await expect(finalizeDeviceReport(d, {
      reportId: agg.report.id, baseUpdatedAt: agg.report.updated_at, useModel: false, log: LOG, input: answers({ numbers: 'wrong' })
    })).rejects.toThrow(/what looks wrong/);
    const final = await finalizeDeviceReport(d, {
      reportId: agg.report.id, baseUpdatedAt: agg.report.updated_at, useModel: false, log: LOG,
      input: answers({ numbers: 'wrong', numbers_note: 'He played twice on Sunday' })
    });
    const v = currentVersion(final)!;
    const measured = v.claims.filter(c => c.kind === 'measured' || c.kind === 'calculated');
    expect(measured.length).toBeGreaterThan(0);
    expect(measured.every(c => c.disputed)).toBe(true);
    const first = currentVersion({ ...agg })!;
    expect(measured.map(c => c.text)).toEqual(first.claims.filter(c => c.kind === 'measured' || c.kind === 'calculated').map(c => c.text));
    expect(texts(final).some(t => t.includes('"He played twice on Sunday"') && t.includes('records were not changed'))).toBe(true);
  });

  it('Gemini sees the ticked sentences but never the comments or the "looks wrong" note; missing ticks are added back', async () => {
    const sent: string[] = [];
    const d = deps({
      requestModelDraft: async (_p, _period, facts) => {
        sent.push(JSON.stringify(facts));
        // A model draft that cites the first fact only and leaves the ticked items out
        return { output: { sections: [{ key: 'coverage', claims: [{ text: 'Sessions were recorded in this period.', kind: 'measured', fact_ids: ['F1'] }] }] }, model_id: 'gemini-x' };
      }
    });
    const agg = await createDeviceReport(d, request({ useModel: true }));
    const final = await finalizeDeviceReport(d, {
      reportId: agg.report.id, baseUpdatedAt: agg.report.updated_at, useModel: true, log: LOG,
      input: answers({ numbers: 'wrong', numbers_note: 'SECRET-NOTE', ticks: ['poor_sleep'], comments: 'SECRET-COMMENT' })
    });
    const last = sent[sent.length - 1];
    expect(last).toContain(TICK_SENTENCES.poor_sleep);
    expect(last).not.toMatch(/SECRET-NOTE|SECRET-COMMENT/);
    expect(currentVersion(final)!.drafter).toMatchObject({ kind: 'ai_model', model_id: 'gemini-x' });
    expect(texts(final)).toContain(TICK_SENTENCES.poor_sleep);
  });

  it('a model sentence with an invented number is left out; changing answers makes a new final version', async () => {
    const d = deps();
    const agg = await createDeviceReport(d, request());
    const draft = templateDraft(withCaregiverFacts(agg.snapshot, answers()));
    draft.sections[0].claims.push({ text: 'The patient answered 999 questions.', kind: 'measured', fact_ids: ['F1'] });
    const figures = buildReportFigures(LOG, agg.snapshot);
    const once = finalizeWithCaregiverInput(agg, { input: answers(), draft, drafter: { kind: 'ai_model', model_id: 'm', prompt_version: 'p' }, figures, now: '2026-10-25T08:00:00.000Z' });
    expect(texts(once).join(' ')).not.toContain('999');
    expect(currentVersion(once)!.rejected[0].text).toContain('999');

    const again = finalizeWithCaregiverInput(once, {
      input: answers({ ticks: ['low_mood'] }), draft: templateDraft(withCaregiverFacts(agg.snapshot, answers({ ticks: ['low_mood'] }))),
      drafter: { kind: 'template', model_id: null, prompt_version: 'template-v1' }, figures, now: '2026-10-25T09:00:00.000Z'
    });
    expect(again.versions).toHaveLength(3);
    expect(() => exportApproved(again, once.versions[1].id, 'P')).toThrow(/newer version/);
    expect(exportApproved(again, again.versions[2].id, 'P').caregiver_input?.ticks).toEqual(['low_mood']);
  });

  it('refuses a report that could not be drafted, and answers that are not valid', async () => {
    const agg = await createDeviceReport(deps(), request());
    const figures = buildReportFigures(LOG, agg.snapshot);
    const failed = { ...agg, report: { ...agg.report, status: 'failed' as const } };
    expect(() => finalizeWithCaregiverInput(failed, { input: answers(), draft: templateDraft(agg.snapshot), drafter: { kind: 'template', model_id: null, prompt_version: null }, figures, now: '2026-10-25T08:00:00.000Z' })).toThrow(ReportError);
    expect(() => finalizeWithCaregiverInput(agg, { input: answers({ comments: 'x'.repeat(2001) }), draft: templateDraft(agg.snapshot), drafter: { kind: 'template', model_id: null, prompt_version: null }, figures, now: '2026-10-25T08:00:00.000Z' })).toThrow(ReportError);
  });
});
