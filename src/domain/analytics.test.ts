import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { buildAnalytics, daysBetween } from './analytics';
import { buildEvidenceTimeline, TimelineNote } from './evidenceTimeline';
import { METRIC_DICTIONARY } from './metricDictionary';
import { ActivityAttempt, ActivityLog, ActivitySession } from './activityLog';
import { buildAdaptivePlan } from './adaptation';
import { toStoredPlan } from './difficultyState';
import { buildSyntheticJourney, JOURNEY_PATIENT_ID } from '../fixtures/journey';
import { SnehaDB } from '../data/repo/db';
import { createDexieActivityLogRepository } from '../data/repo/activityLogRepository';
import { readFileSync } from 'node:fs';

const TZ = 'Asia/Kolkata';
const P = 'patient-a';
let seq = 0;

const session = (startedAt: string, over: Partial<ActivitySession> = {}): ActivitySession => ({
  id: `s-${++seq}`, patient_id: P, activity_type: 'photo_recall', activity_version: 1, difficulty: 2, language: 'en',
  started_at: startedAt, ended_at: new Date(Date.parse(startedAt) + 300_000).toISOString(), end_reason: 'completed', ...over
});
const attempt = (s: ActivitySession, item: number, over: Partial<ActivityAttempt> = {}): ActivityAttempt => ({
  id: `a-${++seq}`, session_id: s.id, patient_id: s.patient_id, item_index: item, attempt_no: 1, content_id: null,
  difficulty: s.difficulty, outcome: 'correct', response_ms: 3000, hints_used: 0, input_mode: 'tap', asr_confidence: null,
  responded_at: s.started_at, ...over
});
function add(log: ActivityLog, s: ActivitySession, n: number, over: Partial<ActivityAttempt> = {}) {
  log.sessions.push(s);
  for (let i = 0; i < n; i++) log.attempts.push(attempt(s, i, over));
  return s;
}
const q = { patientId: P, timeZone: TZ, from: '2026-10-10', to: '2026-10-16' };

describe('buildAnalytics', () => {
  it('an empty period is missing, not zero', () => {
    const a = buildAnalytics({ sessions: [], attempts: [] }, q);
    expect(a.days).toHaveLength(7);
    expect(a.coverage).toEqual({ daysInRange: 7, daysWithSessions: 0 });
    expect(a.summary.firstAttemptAccuracy.status).toBe('no_data');
    expect(a.summary.firstAttemptAccuracy.value).toBeNull();
    expect(a.sessionDurationMs.value).toBeNull();
    expect(a.byActivity).toEqual([]);
    expect(a.daily.every(d => d.sessions === 0)).toBe(true);
  });

  it('buckets by the patient day, not UTC', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-09T18:45:00.000Z'), 1); // 00:15 IST on 10 Oct → inside
    add(log, session('2026-10-16T18:45:00.000Z'), 1); // 00:15 IST on 17 Oct → outside
    const a = buildAnalytics(log, q);
    expect(a.summary.sessions.started).toBe(1);
    expect(a.daily[0]).toMatchObject({ day: '2026-10-10', sessions: 1 });
  });

  it('counts duplicated records once', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    const s = add(log, session('2026-10-11T04:00:00.000Z'), 5);
    log.sessions.push({ ...s });
    log.attempts.push(...log.attempts.map(x => ({ ...x })));
    const a = buildAnalytics(log, q);
    expect(a.summary.sessions.started).toBe(1);
    expect(a.summary.items.presented).toBe(5);
    expect(a.daily[1].sessions).toBe(1);
    expect(a.responseTimes.used).toBe(5);
  });

  it('skips are counted, never as wrong answers', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    const s = add(log, session('2026-10-11T04:00:00.000Z'), 5);
    log.attempts.push(attempt(s, 5, { outcome: 'skipped', response_ms: null }));
    const a = buildAnalytics(log, q);
    expect(a.summary.items.skipped).toBe(1);
    expect(a.summary.firstAttemptAccuracy).toMatchObject({ numerator: 5, denominator: 5 });
  });

  it('splits trends where level, language or version changes, and annotates each change', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-10T04:00:00.000Z'), 5);
    add(log, session('2026-10-11T04:00:00.000Z'), 5);
    add(log, session('2026-10-12T04:00:00.000Z', { difficulty: 3 }), 5);
    add(log, session('2026-10-13T04:00:00.000Z', { difficulty: 3, activity_version: 2, language: 'as' }), 5);
    const photo = buildAnalytics(log, q).byActivity.find(b => b.activityType === 'photo_recall')!;
    expect(photo.trend.map(t => t.segment)).toEqual([0, 0, 1, 2]);
    expect(photo.changes.map(c => c.changed)).toEqual([['level'], ['language', 'version']]);
    expect(photo.trend[2].setting.difficulty).toBe(3);
    expect(photo.trend[0].firstAttemptAccuracy).toMatchObject({ numerator: 5, denominator: 5, status: 'calculated' });
  });

  it('shows no accuracy trend for activities without objective scoring', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-10T04:00:00.000Z', { activity_type: 'conversation' }), 5, { outcome: 'unscorable' });
    const conv = buildAnalytics(log, q).byActivity[0];
    expect(conv.objectiveScoring).toBe(false);
    expect(conv.trend).toEqual([]);
  });

  it('keeps outlier and implausible timings out of the distribution and median', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    const s = add(log, session('2026-10-11T04:00:00.000Z'), 5, { response_ms: 1500 });
    log.attempts.push(attempt(s, 5, { response_ms: 300_000 }), attempt(s, 6, { response_ms: 50 }));
    const a = buildAnalytics(log, q);
    expect(a.responseTimes.used).toBe(5);
    expect(a.responseTimes.bands[0].count).toBe(5);
    expect(a.responseTimes.bands.reduce((n, b) => n + b.count, 0)).toBe(a.summary.medianResponseMs.denominator);
    expect(a.summary.items).toMatchObject({ excludedOutlierTimes: 1, excludedImplausible: 1 });
  });

  it('reports interruptions and session length with their denominators', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-10T04:00:00.000Z'), 1);
    add(log, session('2026-10-11T04:00:00.000Z'), 1);
    add(log, session('2026-10-12T04:00:00.000Z', { end_reason: 'abandoned' }), 1);
    add(log, session('2026-10-13T04:00:00.000Z', { end_reason: 'interrupted' }), 1);
    const a = buildAnalytics(log, q);
    expect(a.sessionsByEnd).toMatchObject({ completed: 2, leftEarly: 1, interrupted: 1 });
    expect(a.sessionDurationMs).toMatchObject({ status: 'insufficient_data', denominator: 2, value: null });
    add(log, session('2026-10-14T04:00:00.000Z'), 1);
    expect(buildAnalytics(log, q).sessionDurationMs).toMatchObject({ status: 'calculated', value: 300_000, denominator: 3 });
  });

  it('filters every part by activity consistently', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-10T04:00:00.000Z'), 5);
    add(log, session('2026-10-10T05:00:00.000Z', { activity_type: 'story_recall' }), 3);
    const a = buildAnalytics(log, { ...q, activityType: 'story_recall' });
    expect(a.summary.sessions.started).toBe(1);
    expect(a.daily[0].sessions).toBe(1);
    expect(a.daily[0].presented).toBe(3);
    expect(a.byActivity.map(b => b.activityType)).toEqual(['story_recall']);
    expect(a.responseTimes.used).toBe(3);
  });

  it('ignores other patients', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-10T04:00:00.000Z', { patient_id: 'other' }), 5);
    expect(buildAnalytics(log, q).summary.sessions.started).toBe(0);
  });

  it('daysBetween covers month ends', () => {
    expect(daysBetween('2026-10-30', '2026-11-02')).toEqual(['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02']);
  });
});

describe('synthetic fixture: chart totals match the database', () => {
  it('daily sessions and items equal what IndexedDB holds for each day', async () => {
    const { log } = buildSyntheticJourney();
    const db = new SnehaDB('analytics-fixture');
    await createDexieActivityLogRepository(db).importLog(log);
    const range = { patientId: JOURNEY_PATIENT_ID, timeZone: TZ, from: '2026-10-15', to: '2026-10-25' };
    const stored = await db.sessions.where('patient_id').equals(JOURNEY_PATIENT_ID).toArray();
    const a = buildAnalytics(log, range);

    expect(a.daily.reduce((n, d) => n + d.sessions, 0)).toBe(stored.length);
    for (const d of a.daily) {
      const onDay = stored.filter(s => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(s.started_at)) === d.day);
      expect(d.sessions).toBe(onDay.length);
      const items = new Set((await db.attempts.where('session_id').anyOf(onDay.map(s => s.id)).toArray()).map(x => `${x.session_id}#${x.item_index}`));
      expect(d.presented).toBe(items.size);
    }
    // Hand-checked fixture totals (see journey.test.ts)
    expect(a.summary.sessions).toMatchObject({ started: 5, completed: 4 });
    expect(a.summary.items.presented).toBe(12);
    await db.delete();
  });
});

describe('buildEvidenceTimeline', () => {
  const plan = buildAdaptivePlan({
    date: '2026-10-12', now: '2026-10-12T03:00:00.000Z', timeZone: TZ, patientId: P, voiceLanguage: 'en',
    photoCount: 1, routineSteps: 2, availableBuiltIn: { object_recognition: 1, pattern_sequence: 1, story_recall: 1 },
    baseline: { photo_recall: 2, object_recognition: 2, pattern_sequence: 2, story_recall: 2, routine_recall: 1 },
    notes: [{ id: 'n1', observed_at: '2026-10-12T02:00:00.000Z', category: 'sleep', effect: 1 }], log: { sessions: [], attempts: [] }
  });
  const notes: TimelineNote[] = [
    { id: 'n1', observed_at: '2026-10-12T02:00:00.000Z', category: 'sleep', effect: 1, note: 'Synthetic: woke twice' },
    { id: 'n2', observed_at: null, category: 'mood', effect: null, note: 'older note' }
  ];

  it('joins sessions, notes and plans newest first, each with its source', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-12T05:00:00.000Z'), 2);
    const { entries, undatedNotes } = buildEvidenceTimeline({ log, notes, plans: [toStoredPlan(plan, '2026-10-12T03:00:00.000Z')] }, q);
    expect(entries.map(e => [e.kind, e.source])).toEqual([
      ['session', 'measured'], ['plan', 'calculated'], ['observation', 'caregiver_reported']
    ]);
    expect(entries[2].title).toBe('Sleep: affecting activities a little');
    expect(entries[1].title).toMatch(/shorter session/);
    expect(entries[0].details[1]).toMatch(/2 of 2 scored answers right first time/);
    expect(undatedNotes).toBe(1);
  });

  it('filters by kind and range', () => {
    const { entries } = buildEvidenceTimeline({ log: { sessions: [], attempts: [] }, notes, plans: [] }, { ...q, kinds: ['plan'] });
    expect(entries).toEqual([]);
    const outside = buildEvidenceTimeline({ log: { sessions: [], attempts: [] }, notes, plans: [] }, { ...q, from: '2026-10-13' });
    expect(outside.entries).toEqual([]);
  });
});

describe('metric dictionary', () => {
  it('every metric is documented in docs/ANALYTICS.md', () => {
    const doc = readFileSync('docs/ANALYTICS.md', 'utf8');
    for (const m of METRIC_DICTIONARY) expect(doc, m.label).toContain(m.label);
  });
});
