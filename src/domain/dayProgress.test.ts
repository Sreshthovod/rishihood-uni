import { describe, it, expect } from 'vitest';
import { buildDayProgress, countAndRate, dayDiff, summarizeDays } from './dayProgress';
import { ActivityAttempt, ActivityLog, ActivitySession } from './activityLog';
import { buildSyntheticJourney, JOURNEY_PATIENT_ID } from '../fixtures/journey';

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
function add(log: ActivityLog, s: ActivitySession, outcomes: (Partial<ActivityAttempt>)[]) {
  log.sessions.push(s);
  outcomes.forEach((over, i) => log.attempts.push(attempt(s, i, over)));
  return s;
}
const right = (n: number) => Array.from({ length: n }, () => ({}));
const q = (today: string) => ({ patientId: P, timeZone: TZ, today });

describe('buildDayProgress', () => {
  it('no practice yet: nothing to show', () => {
    expect(buildDayProgress({ sessions: [], attempts: [] }, q('2026-10-20'))).toBeNull();
  });

  it('Day 1 is the first practice day in the patient time zone; empty days stay as gaps', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-09T19:00:00Z'), right(2)); // 00:30 IST on 10 Oct (still 9 Oct in UTC)
    add(log, session('2026-10-13T05:00:00Z'), right(2));
    const p = buildDayProgress(log, q('2026-10-13'))!;
    expect(p.startDay).toBe('2026-10-10');
    expect(p.days.map(d => [d.dayNo, d.date, d.practised])).toEqual([
      [1, '2026-10-10', true], [2, '2026-10-11', false], [3, '2026-10-12', false], [4, '2026-10-13', true]
    ]);
    expect(p.days[1].summary.firstAttemptAccuracy.status).toBe('no_data');
    expect(dayDiff('2026-10-30', '2026-11-02')).toBe(3);
  });

  it('weeks of 7 days, Week 2 starting on Day 8', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-01T05:00:00Z'), right(1));
    const p = buildDayProgress(log, q('2026-10-10'))!;
    expect(p.days).toHaveLength(10);
    expect(p.weeks.map(w => w.map(d => d.dayNo))).toEqual([[1, 2, 3, 4, 5, 6, 7], [8, 9, 10]]);
  });

  it('a small day shows counts but no percentage; 5 answers give one', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-10T05:00:00Z'), [{}, {}, {}, { outcome: 'incorrect' }]);
    add(log, session('2026-10-11T05:00:00Z'), [{}, {}, {}, {}, { outcome: 'incorrect' }]);
    const [d1, d2] = buildDayProgress(log, q('2026-10-11'))!.days;
    expect(countAndRate(d1.summary.firstAttemptAccuracy)).toEqual({ counts: '3 of 4', percent: null });
    expect(countAndRate(d2.summary.firstAttemptAccuracy)).toEqual({ counts: '4 of 5', percent: 80 });
  });

  it('never counts not understood, skipped, no answer or conversation answers as wrong; caregiver help is left out', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-10T05:00:00Z'), [
      ...right(5), { outcome: 'recognition_failed' }, { outcome: 'skipped' }, { outcome: 'timeout' }, { caregiver_assisted: true, outcome: 'incorrect' }
    ]);
    add(log, session('2026-10-10T06:00:00Z', { activity_type: 'conversation' }), [{ outcome: 'unscorable', input_mode: 'voice' }]);
    const [d] = buildDayProgress(log, q('2026-10-10'))!.days;
    expect(countAndRate(d.summary.firstAttemptAccuracy)).toEqual({ counts: '5 of 5', percent: 100 });
    expect(d.summary.items).toMatchObject({ presented: 10, notUnderstood: 1, skipped: 1, timedOut: 1, unscorable: 1, caregiverAssisted: 1 });
    const conversation = d.activities.find(a => a.activityType === 'conversation')!;
    expect(conversation.objectiveScoring).toBe(false);
  });

  it('duplicates count once, other patients and technical problems are left out', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    const s = add(log, session('2026-10-10T05:00:00Z'), right(5));
    log.sessions.push({ ...s });
    log.attempts.push(...log.attempts.map(a => ({ ...a })));
    add(log, session('2026-10-09T05:00:00Z', { patient_id: 'someone-else' }), right(5));
    add(log, session('2026-10-08T05:00:00Z', { end_reason: 'technical_error' }), right(5));
    const p = buildDayProgress(log, q('2026-10-10'))!;
    expect(p.startDay).toBe('2026-10-10');
    expect(p.days[0].summary.sessions.started).toBe(1);
    expect(p.days[0].summary.items.presented).toBe(5);
  });

  it('flags a level change, counts minutes, and the overall equals the sum of the days', () => {
    const log: ActivityLog = { sessions: [], attempts: [] };
    add(log, session('2026-10-10T05:00:00Z'), right(5));
    add(log, session('2026-10-11T05:00:00Z', { difficulty: 3 }), [...right(4), { outcome: 'incorrect' }]);
    add(log, session('2026-10-11T07:00:00Z', { end_reason: 'interrupted' }), right(1));
    const p = buildDayProgress(log, q('2026-10-11'))!;
    expect(p.days[0].settingChanges).toEqual([]);
    expect(p.days[1].settingChanges[0]).toMatchObject({ changed: ['level'], from: { difficulty: 2 }, to: { difficulty: 3 } });
    expect(p.days[0].minutesPractised).toBe(5);
    expect(p.days[1].minutesPractised).toBe(5); // the cut-short session is not counted
    expect(p.overallMinutes).toBe(10);
    expect(p.overall.items.presented).toBe(p.days.reduce((n, d) => n + d.summary.items.presented, 0));
    expect(p.overall.firstAttemptAccuracy.numerator).toBe(10); // answers given before a session was cut short still count
    expect(summarizeDays(log, { patientId: P, timeZone: TZ }, p.days)!.items.presented).toBe(11);
  });
});

describe('synthetic fixture (hand-checked, see journey.test.ts)', () => {
  it('Day 1 and Day 2 match the journey', () => {
    const { log } = buildSyntheticJourney();
    const p = buildDayProgress(log, { patientId: JOURNEY_PATIENT_ID, timeZone: TZ, today: '2026-10-23' })!;
    expect(p.startDay).toBe('2026-10-20');
    expect(p.days.map(d => [d.dayNo, d.date, d.practised])).toEqual([
      [1, '2026-10-20', true], [2, '2026-10-21', true], [3, '2026-10-22', false], [4, '2026-10-23', false]
    ]);
    expect(p.days[0].activities.map(a => a.activityType).sort()).toEqual(['conversation', 'object_recognition']);
    expect(p.days[1].activities.map(a => a.activityType).sort()).toEqual(['photo_recall', 'routine_recall', 'story_recall']);
    expect(p.overall.sessions).toMatchObject({ started: 5, completed: 4 });
    expect(p.overall.items.presented).toBe(12);
    expect(p.days[0].summary.sessions.started + p.days[1].summary.sessions.started).toBe(5);
  });
});
