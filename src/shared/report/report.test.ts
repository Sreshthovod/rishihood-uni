import { describe, it, expect } from 'vitest';
import { buildEvidenceSnapshot, SnapshotInput } from './snapshot';
import { validateDraft } from './validate';
import { templateDraft } from './templateDrafter';
import { draftReport, ModelClient, modelFacts } from './modelDraft';
import {
  approveVersion, contentHashOf, currentVersion, editClaim, effectiveReview, exportApproved, recordReview, ReportError,
  reviewProgress, reviseReport, startReport, versionState
} from './workflow';
import { ReportAggregate } from './types';
import { ActivityAttempt, ActivityLog, ActivitySession } from '../../domain/activityLog';

const P = 'patient-a';
const TZ = 'Asia/Kolkata';
let seq = 0;

function journey(): ActivityLog {
  const log: ActivityLog = { sessions: [], attempts: [] };
  const days = ['2026-10-10', '2026-10-11', '2026-10-12', '2026-10-13'];
  days.forEach((day, d) => {
    const s: ActivitySession = {
      id: `s-${++seq}`, patient_id: P, activity_type: 'photo_recall', activity_version: 1, difficulty: d < 2 ? 1 : 2, language: 'en',
      started_at: `${day}T04:00:00.000Z`, ended_at: `${day}T04:06:00.000Z`, end_reason: 'completed'
    };
    log.sessions.push(s);
    for (let i = 0; i < 5; i++) {
      const a: ActivityAttempt = {
        id: `a-${++seq}`, session_id: s.id, patient_id: P, item_index: i, attempt_no: 1, content_id: null, difficulty: s.difficulty,
        outcome: i < 4 - (d % 2) ? 'correct' : 'incorrect', response_ms: 3000 + i * 500, hints_used: i === 0 ? 1 : 0,
        input_mode: i === 4 ? 'voice' : 'tap', asr_confidence: i === 4 ? 0.9 : null, responded_at: s.started_at
      };
      log.attempts.push(a);
    }
  });
  return log;
}

const LOG = journey();
const input = (over: Partial<SnapshotInput> = {}): SnapshotInput => ({
  reportId: 'r-1', patientId: P, timeZone: TZ, from: '2026-10-08', to: '2026-10-14',
  options: { includeObservations: true, activityTypes: [] }, log: LOG,
  notes: [{ id: 'n-1', observed_at: '2026-10-11T02:00:00.000Z', category: 'sleep', effect: 1, note: 'Synthetic: Mrs Example woke twice' }],
  plans: [], now: '2026-10-15T05:00:00.000Z', ...over
});

const snapshot = buildEvidenceSnapshot(input());
const start = (draft: unknown = templateDraft(snapshot)) =>
  startReport({ reportId: 'r-1', patientId: P, createdBy: 'cg-1', now: '2026-10-15T05:00:00.000Z', snapshot, draft, drafter: { kind: 'template', model_id: null, prompt_version: 'template-v1' } });

let tick = 0;
const at = () => new Date(Date.UTC(2026, 9, 15, 6, 0, ++tick)).toISOString();

/** Reviews every claim of the current version with the given verdict (or per-claim overrides). */
function reviewAll(agg: ReportAggregate, verdict: 'accurate' | 'unable_to_verify' = 'accurate', overrides: Record<number, [string, string?]> = {}) {
  for (const c of currentVersion(agg)!.claims) {
    if (effectiveReview(agg, c)) continue;
    const [v, correction] = overrides[c.seq] ?? [verdict];
    agg = recordReview(agg, { claimId: c.id, verdict: v as never, correction, reviewerId: 'cg-1', now: at() });
  }
  return agg;
}

describe('evidence snapshot', () => {
  it('is deterministic, cites records, and covers the period', () => {
    const again = buildEvidenceSnapshot(input());
    expect(again.content_hash).toBe(snapshot.content_hash);
    expect(snapshot.counts).toMatchObject({ sessions: 4, attempts: 20, observations: 1 });
    const coverage = snapshot.facts[0];
    expect(coverage.text).toBe('Activity sessions were recorded on 4 of 7 days from 2026-10-08 to 2026-10-14 (4 sessions).');
    expect(coverage.evidence).toHaveLength(4);
    expect(snapshot.facts.some(f => /setting changed \(level 1 to 2\)/.test(f.text))).toBe(true);
    expect(snapshot.facts.filter(f => f.kind === 'limitation').length).toBeGreaterThanOrEqual(2);
  });

  it('never gives a language model caregiver free text', () => {
    const facts = modelFacts(snapshot);
    expect(JSON.stringify(facts)).not.toContain('Mrs Example');
    expect(JSON.stringify(facts)).not.toContain('s-'); // no record ids
    expect(snapshot.facts.find(f => f.topic === 'observation')!.text).toContain('Mrs Example'); // but the caregiver sees it
  });

  it('states plainly when there is no evidence', () => {
    const empty = buildEvidenceSnapshot(input({ log: { sessions: [], attempts: [] }, notes: [] }));
    expect(empty.facts[0].text).toBe('No activity sessions were recorded from 2026-10-08 to 2026-10-14.');
    expect(empty.facts.some(f => f.text.startsWith('No caregiver notes'))).toBe(true);
  });

  it('respects the options', () => {
    const s = buildEvidenceSnapshot(input({ options: { includeObservations: false, activityTypes: ['story_recall'] } }));
    expect(s.counts).toMatchObject({ sessions: 0, observations: 0 });
    expect(s.facts.some(f => f.topic === 'observation')).toBe(false);
  });
});

describe('draft validation', () => {
  it('accepts the rule-based draft entirely', () => {
    const r = validateDraft(templateDraft(snapshot), snapshot, 'v');
    if ('error' in r) throw new Error(r.error);
    expect(r.rejected).toEqual([]);
    expect(r.claims.length).toBe(snapshot.facts.length + 3);
  });

  it('rejects hallucinated numbers, dates, fact ids, diagnoses, advice and causal claims', () => {
    const f1 = snapshot.facts[0];
    const draft = {
      sections: [{
        key: 'activity_results', claims: [
          { text: 'Sessions were recorded on 4 of 7 days.', kind: 'measured', fact_ids: [f1.id] },
          { text: 'Sessions were recorded on 6 of 7 days.', kind: 'measured', fact_ids: [f1.id] },
          { text: 'A session happened on 2026-09-01.', kind: 'measured', fact_ids: [f1.id] },
          { text: 'Results were recorded.', kind: 'measured', fact_ids: ['F999'] },
          { text: 'Accuracy was 92%.', kind: 'calculated', fact_ids: [] },
          { text: 'These results suggest early dementia.', kind: 'measured', fact_ids: [f1.id] },
          { text: 'Consider increasing the medication dose.', kind: 'measured', fact_ids: [f1.id] },
          { text: 'Fewer sessions were due to poor sleep.', kind: 'measured', fact_ids: [f1.id] },
          { text: 'Memory is declining.', kind: 'measured', fact_ids: [f1.id] }
        ]
      }]
    };
    const r = validateDraft(draft, snapshot, 'v');
    if ('error' in r) throw new Error(r.error);
    expect(r.claims.filter(c => c.section === 'activity_results').map(c => c.text)).toEqual(['Sessions were recorded on 4 of 7 days.']);
    expect(r.claims[0].evidence).toEqual(f1.evidence); // evidence comes from the fact, not the drafter
    expect(r.rejected.map(x => x.reasons[0])).toEqual([
      'numbers not in the cited facts: 6', 'dates not in the cited facts: 2026-09-01', 'cites a fact that does not exist',
      'factual claim without a cited fact', 'diagnostic language', 'medication or treatment advice', 'causal claim', 'decline language'
    ]);
    // Limitations the drafter left out are added in their exact wording
    expect(r.claims.filter(c => c.section === 'limitations').length).toBe(snapshot.facts.filter(f => f.kind === 'limitation').length);
  });

  it('rejects output that is not a draft at all', () => {
    expect(validateDraft({ report: 'free text' }, snapshot, 'v')).toHaveProperty('error');
    expect(validateDraft('Patient is doing great', snapshot, 'v')).toHaveProperty('error');
  });
});

describe('language model drafting', () => {
  const model = (behaviour: () => Promise<unknown>): ModelClient => ({ modelId: 'test-model', generateJson: behaviour });

  it('uses valid model output and records the model', async () => {
    const out = { sections: [{ key: 'coverage', claims: [{ text: 'Sessions on 4 of 7 days.', kind: 'measured', fact_ids: ['F1'] }] }] };
    const r = await draftReport(snapshot, model(async () => out), { requested: true });
    expect(r.drafter).toMatchObject({ kind: 'ai_model', model_id: 'test-model', prompt_version: 'report-draft-v1' });
    const agg = startReport({ reportId: 'r-m', patientId: P, createdBy: 'cg', now: at(), snapshot, draft: r.output, drafter: r.drafter });
    expect(currentVersion(agg)!.claims[0].text).toBe('Sessions on 4 of 7 days.');
  });

  it('falls back to fixed rules on provider failure, timeout or unusable output, saying why', async () => {
    const failing = await draftReport(snapshot, model(async () => { throw new Error('HTTP 503'); }), { requested: true });
    expect(failing.drafter).toMatchObject({ kind: 'template', fallback_reason: expect.stringContaining('HTTP 503') });
    const garbage = await draftReport(snapshot, model(async () => ({ nonsense: true })), { requested: true });
    expect(garbage.drafter.fallback_reason).toMatch(/could not be used/);
    const hallucinated = await draftReport(snapshot, model(async () => ({ sections: [{ key: 'coverage', claims: [{ text: 'Seen on 9 days.', kind: 'measured', fact_ids: ['F1'] }] }] })), { requested: true });
    expect(hallucinated.drafter.kind).toBe('template');
    const none = await draftReport(snapshot, null, { requested: true });
    expect(none.drafter.fallback_reason).toMatch(/No language model/);
  });
});

describe('report workflow', () => {
  it('runs request → draft → review → revise → second review → approve → export', () => {
    let agg = start();
    expect(agg.report.status).toBe('draft');
    const v1 = currentVersion(agg)!;
    const measured = v1.claims.find(c => c.kind === 'calculated')!;
    const question = v1.claims.find(c => c.kind === 'interpretation')!;

    agg = reviewAll(agg, 'accurate', {
      [measured.seq]: ['incorrect', 'She did better than this; the tablet froze twice'],
      [question.seq]: ['partly_accurate', 'Ask whether mornings are better than evenings'],
      [v1.claims[0].seq]: ['unable_to_verify']
    });
    expect(agg.report.status).toBe('revision_needed');
    expect(() => approveVersion(agg, { versionId: v1.id, by: 'cg-1', now: at() })).toThrow(/revise first/);

    agg = reviseReport(agg, at());
    const v2 = currentVersion(agg)!;
    expect(v2.version_no).toBe(2);
    expect(agg.report.status).toBe('draft');
    // The disputed measurement is kept unchanged and flagged; the correction sits beside it
    const kept = v2.claims.find(c => c.source_claim_id === measured.id && c.origin === 'kept')!;
    expect(kept).toMatchObject({ text: measured.text, disputed: true });
    expect(v2.claims.some(c => c.origin === 'caregiver_correction' && c.text.includes('stored activity records were not changed'))).toBe(true);
    expect(v2.claims.find(c => c.source_claim_id === question.id)!.text).toBe('Corrected by the caregiver: "Ask whether mornings are better than evenings"');
    expect(v2.claims.find(c => c.source_claim_id === v1.claims[0].id)!.unverified).toBe(true);
    expect(v2.diff!.map(d => d.change)).toContain('edited');
    expect(v2.revision_rationale).toMatch(/No new facts were added/);

    // Only the changed claims need the second review; confirmed ones carry over
    const before = reviewProgress(agg);
    expect(before.reviewed).toBeGreaterThan(0);
    expect(before.reviewed).toBeLessThan(before.total);
    agg = reviewAll(agg);
    expect(agg.reviews.filter(r => r.review_round === 2).length).toBe(before.total - before.reviewed);
    agg = approveVersion(agg, { versionId: v2.id, by: 'cg-1', now: at() });
    expect(agg.report.status).toBe('approved');

    const doc = exportApproved(agg, v2.id, 'Test Patient');
    expect(doc.version_no).toBe(2);
    expect(doc.disclaimer).toMatch(/not a diagnosis/);
    const all = doc.sections.flatMap(s => s.claims);
    expect(all.find(c => c.text === measured.text)!.verification).toBe('Disputed by caregiver');
    expect(all.some(c => c.verification === 'Not verified')).toBe(true);
    expect(all.some(c => c.verification === 'Confirmed by caregiver')).toBe(true);
    // Saved reviews keep the original wording's claim, reviewer and time
    expect(agg.reviews.find(r => r.claim_id === measured.id)).toMatchObject({ verdict: 'incorrect', reviewer_id: 'cg-1', review_round: 1 });
  });

  it('requires a correction for incorrect or partly accurate', () => {
    const agg = start();
    const c = currentVersion(agg)!.claims[0];
    expect(() => recordReview(agg, { claimId: c.id, verdict: 'incorrect', correction: '  ', reviewerId: 'cg', now: at() })).toThrow(ReportError);
  });

  it('cannot approve before every claim is reviewed', () => {
    const agg = start();
    expect(() => approveVersion(agg, { versionId: currentVersion(agg)!.id, by: 'cg', now: at() })).toThrow(/Review every claim/);
  });

  it('an edit creates a new version and the earlier approval no longer applies', () => {
    let agg = reviewAll(start());
    const v1 = currentVersion(agg)!;
    agg = approveVersion(agg, { versionId: v1.id, by: 'cg-1', now: at() });
    expect(exportApproved(agg, v1.id, 'X').version_no).toBe(1);

    const q = v1.claims.find(c => c.kind === 'interpretation')!;
    agg = editClaim(agg, { claimId: q.id, text: 'Is the patient comfortable with two short sessions a day?', by: 'cg-1', now: at() });
    expect(agg.report.status).toBe('draft');
    expect(versionState(agg, agg.versions[0])).toBe('superseded');
    expect(() => exportApproved(agg, v1.id, 'X')).toThrow(/newer version/);
    expect(() => exportApproved(agg, currentVersion(agg)!.id, 'X')).toThrow(/Only an approved version/);
    // Only the edited claim needs review again
    expect(reviewProgress(agg)).toMatchObject({ reviewed: reviewProgress(agg).total - 1 });
    expect(() => editClaim(agg, { claimId: currentVersion(agg)!.claims[0].id, text: 'Signs of dementia.', by: 'cg', now: at() })).toThrow(/diagnostic/);
  });

  it('refuses to export content that does not match the approval', () => {
    let agg = reviewAll(start());
    const v = currentVersion(agg)!;
    agg = approveVersion(agg, { versionId: v.id, by: 'cg', now: at() });
    const tampered = { ...agg, versions: [{ ...agg.versions[0], claims: agg.versions[0].claims.map((c, i) => (i === 0 ? { ...c, text: 'Changed after approval' } : c)) }] };
    expect(() => exportApproved(tampered, v.id, 'X')).toThrow(/does not match/);
    expect(() => exportApproved(agg, 'another-version', 'X')).toThrow(/does not belong/);
    expect(contentHashOf(v.claims)).toBe(v.content_hash);
  });

  it('a draft that fails validation marks the report failed, and it accepts no reviews', () => {
    const agg = start({ sections: [{ key: 'coverage', claims: [{ text: 'Made up 99 days.', kind: 'measured', fact_ids: ['F1'] }] }] });
    expect(agg.report.status).toBe('failed');
    expect(agg.versions).toEqual([]);
    expect(() => editClaim(agg, { claimId: 'x', text: 'y', by: 'cg', now: at() })).toThrow(/could not be drafted/);
  });

  it('is deterministic: the same request gives the same ids and content', () => {
    const a = start();
    const b = start();
    expect(b.versions[0].id).toBe(a.versions[0].id);
    expect(b.versions[0].content_hash).toBe(a.versions[0].content_hash);
  });
});
