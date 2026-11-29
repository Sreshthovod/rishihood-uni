import { describe, it, expect } from 'vitest';
import {
  computeMetrics,
  compareFirstAttemptAccuracyToBaseline,
  localDayKey,
  summarizeByActivity,
  METRIC_RULES
} from './metrics';
import { ActivityAttempt, ActivityLog, ActivitySession } from './activityLog';

const TZ = 'Asia/Kolkata';
const P = 'patient-a';

let seq = 0;
const session = (over: Partial<ActivitySession> = {}): ActivitySession => ({
  id: `s-${++seq}`,
  patient_id: P,
  activity_type: 'photo_recall',
  difficulty: 1,
  language: 'as',
  started_at: '2026-10-10T04:00:00.000Z',
  ended_at: '2026-10-10T04:05:00.000Z',
  end_reason: 'completed',
  ...over
});

const attempt = (s: ActivitySession, item: number, over: Partial<ActivityAttempt> = {}): ActivityAttempt => ({
  id: `a-${++seq}`,
  session_id: s.id,
  patient_id: s.patient_id,
  item_index: item,
  attempt_no: 1,
  content_id: null,
  difficulty: s.difficulty,
  outcome: 'correct',
  response_ms: 2000,
  hints_used: 0,
  input_mode: 'tap',
  asr_confidence: null,
  responded_at: s.started_at,
  ...over
});

/** n items each answered correctly on the first try with the given response time. */
const correctItems = (s: ActivitySession, n: number, startIndex = 0, ms = 2000) =>
  Array.from({ length: n }, (_, i) => attempt(s, startIndex + i, { response_ms: ms }));

const query = { patientId: P, timeZone: TZ };

describe('localDayKey', () => {
  it('buckets by the patient time zone, not UTC', () => {
    // 19:00 UTC on 1 Oct is 00:30 IST on 2 Oct
    expect(localDayKey('2026-10-01T19:00:00.000Z', TZ)).toBe('2026-10-02');
    expect(localDayKey('2026-10-01T18:29:00.000Z', TZ)).toBe('2026-10-01');
  });
});

describe('computeMetrics', () => {
  it('reports no_data and zero counts for an empty log', () => {
    const m = computeMetrics({ sessions: [], attempts: [] }, query);
    expect(m.sessions.started).toBe(0);
    expect(m.items.presented).toBe(0);
    for (const v of [m.completionRate, m.responseRate, m.firstAttemptAccuracy, m.eventualAccuracy, m.assistanceRate, m.medianResponseMs]) {
      expect(v.status).toBe('no_data');
      expect(v.value).toBeNull();
    }
  });

  it('counts items and withholds rates below the minimum sample size', () => {
    const s = session();
    const log: ActivityLog = {
      sessions: [s],
      attempts: [
        attempt(s, 0, { response_ms: 1500 }), // correct first try
        attempt(s, 1, { outcome: 'incorrect', response_ms: 3000 }), // wrong, then right
        attempt(s, 1, { attempt_no: 2, response_ms: 2000 }),
        attempt(s, 2, { outcome: 'skipped', response_ms: null }),
        attempt(s, 3, { hints_used: 1, response_ms: 4000 }), // correct with a hint
        attempt(s, 4, { outcome: 'timeout', response_ms: null })
      ]
    };
    const m = computeMetrics(log, query);

    expect(m.items.presented).toBe(5);
    expect(m.items.responded).toBe(3);
    expect(m.items.skipped).toBe(1);
    expect(m.items.timedOut).toBe(1);
    expect(m.items.abandoned).toBe(0);

    // 3 of 5 presented items got a response; 5 >= minimum so it is calculated
    expect(m.responseRate).toMatchObject({ status: 'calculated', numerator: 3, denominator: 5 });
    expect(m.responseRate.value).toBeCloseTo(0.6);

    // only 3 items are eligible for accuracy (< 5): value withheld, counts kept
    expect(m.firstAttemptAccuracy).toMatchObject({ status: 'insufficient_data', value: null, numerator: 2, denominator: 3 });
    expect(m.eventualAccuracy).toMatchObject({ status: 'insufficient_data', numerator: 3, denominator: 3 });
    expect(m.assistanceRate).toMatchObject({ status: 'insufficient_data', numerator: 1, denominator: 3 });

    // one session < MIN_SESSIONS_FOR_RATE
    expect(m.completionRate).toMatchObject({ status: 'insufficient_data', numerator: 1, denominator: 1 });
  });

  it('calculates rates and median from a sufficient sample', () => {
    const s1 = session();
    const s2 = session();
    const s3 = session();
    const s4 = session({ end_reason: 'abandoned' });
    const log: ActivityLog = {
      sessions: [s1, s2, s3, s4],
      attempts: [
        attempt(s1, 0, { response_ms: 1000 }),
        attempt(s1, 1, { response_ms: 2000 }),
        attempt(s2, 0, { response_ms: 3000 }),
        attempt(s2, 1, { response_ms: 4000, hints_used: 2 }),
        attempt(s3, 0, { response_ms: 5000 }),
        attempt(s3, 1, { outcome: 'incorrect', response_ms: 6000 }),
        attempt(s3, 1, { attempt_no: 2, response_ms: 1000 }),
        attempt(s4, 0, { outcome: 'incorrect', response_ms: 7000 })
      ]
    };
    const m = computeMetrics(log, query);

    expect(m.sessions).toMatchObject({ started: 4, completed: 3, open: 0, excludedTechnical: 0 });
    expect(m.completionRate.value).toBeCloseTo(3 / 4);

    // 7 eligible items: 5 correct first try, 6 eventually correct
    expect(m.firstAttemptAccuracy).toMatchObject({ status: 'calculated', numerator: 5, denominator: 7 });
    expect(m.firstAttemptAccuracy.value).toBeCloseTo(5 / 7);
    expect(m.eventualAccuracy.value).toBeCloseTo(6 / 7);
    expect(m.assistanceRate.value).toBeCloseTo(1 / 7);

    // median of first-try-correct times [1000,2000,3000,4000,5000]
    expect(m.medianResponseMs).toMatchObject({ status: 'calculated', value: 3000, denominator: 5 });
  });

  it('uses the mean of the two middle values for an even-sized median', () => {
    const s = session();
    const times = [1000, 2000, 3000, 4000, 5000, 6000];
    const log: ActivityLog = { sessions: [s], attempts: times.map((ms, i) => attempt(s, i, { response_ms: ms })) };
    expect(computeMetrics(log, query).medianResponseMs.value).toBe(3500);
  });

  it('applies the documented exclusions', () => {
    const ok = session();
    const broken = session({ end_reason: 'technical_error' });
    const open = session({ end_reason: null, ended_at: null });
    const log: ActivityLog = {
      sessions: [ok, broken, open],
      attempts: [
        ...correctItems(ok, 5),
        attempt(ok, 5, { response_ms: 100 }), // implausibly fast
        attempt(ok, 6, { input_mode: 'voice', asr_confidence: 0.3 }), // uncertain speech recognition
        attempt(ok, 7, { response_ms: 200_000 }), // correct but extreme response time
        ...correctItems(broken, 4), // technical error: excluded entirely
        ...correctItems(open, 2)
      ]
    };
    const m = computeMetrics(log, query);

    expect(m.sessions).toMatchObject({ started: 3, completed: 1, open: 1, excludedTechnical: 1 });
    // open sessions are not in the completion denominator; technical errors are excluded
    expect(m.completionRate).toMatchObject({ numerator: 1, denominator: 1, status: 'insufficient_data' });

    // ok: 8 items, open: 2 items; broken session items are not counted
    expect(m.items.presented).toBe(10);
    expect(m.items.excludedImplausible).toBe(1);
    expect(m.items.excludedLowConfidence).toBe(1);
    // eligible = 5 + outlier item + 2 open = 8
    expect(m.firstAttemptAccuracy).toMatchObject({ numerator: 8, denominator: 8 });
    // the outlier counts toward accuracy but not toward the median
    expect(m.items.excludedOutlierTimes).toBe(1);
    expect(m.medianResponseMs.denominator).toBe(7);
  });

  it('filters by patient, activity type, difficulty and local date range', () => {
    const lateNight = session({ started_at: '2026-10-01T19:00:00.000Z' }); // 2 Oct in IST
    const otherPatient = session({ patient_id: 'patient-b' });
    const story = session({ activity_type: 'story_recall' });
    const hard = session({ difficulty: 3 });
    const log: ActivityLog = {
      sessions: [lateNight, otherPatient, story, hard],
      attempts: [
        ...correctItems(lateNight, 1),
        ...correctItems(otherPatient, 1),
        ...correctItems(story, 1),
        ...correctItems(hard, 1)
      ]
    };

    expect(computeMetrics(log, query).sessions.started).toBe(3); // patient-b excluded
    expect(computeMetrics(log, { ...query, activityType: 'story_recall' }).sessions.started).toBe(1);
    expect(computeMetrics(log, { ...query, difficulty: 3 }).sessions.started).toBe(1);
    expect(computeMetrics(log, { ...query, from: '2026-10-02', to: '2026-10-02' }).sessions.started).toBe(1);
    expect(computeMetrics(log, { ...query, from: '2026-10-03' }).sessions.started).toBe(2);
  });

  it('excludes interrupted sessions from the completion rate but keeps their answers', () => {
    const done = [session(), session(), session()];
    const interrupted = session({ end_reason: 'interrupted' });
    const log: ActivityLog = { sessions: [...done, interrupted], attempts: correctItems(interrupted, 2) };
    const m = computeMetrics(log, query);
    expect(m.sessions.open).toBe(1);
    expect(m.completionRate).toMatchObject({ numerator: 3, denominator: 3, status: 'calculated' });
    expect(m.items.responded).toBe(2);
  });

  it('keeps unscorable answers, recognition failures and caregiver-assisted answers out of accuracy', () => {
    const s = session();
    const log: ActivityLog = {
      sessions: [s],
      attempts: [
        ...correctItems(s, 5),
        attempt(s, 5, { outcome: 'unscorable' }),                       // open conversation answer
        attempt(s, 6, { outcome: 'recognition_failed', response_ms: null, input_mode: 'voice' }),
        attempt(s, 7, { outcome: 'incorrect', caregiver_assisted: true }), // helped: not a wrong answer
        attempt(s, 8, { outcome: 'recognition_failed', response_ms: null, input_mode: 'voice' }),
        attempt(s, 8, { attempt_no: 2, outcome: 'correct', input_mode: 'tap' }) // understood on retry
      ]
    };
    const m = computeMetrics(log, query);
    expect(m.items).toMatchObject({ presented: 9, responded: 8, notUnderstood: 1, unscorable: 1, caregiverAssisted: 1 });
    // only the five plain answers count: none wrong
    expect(m.firstAttemptAccuracy).toMatchObject({ numerator: 5, denominator: 5 });
  });

  it('counts items left unanswered on exit as presented but not answered', () => {
    const s = session({ end_reason: 'abandoned' });
    const log: ActivityLog = {
      sessions: [s],
      attempts: [attempt(s, 0), attempt(s, 1, { outcome: 'abandoned', response_ms: null })]
    };
    const m = computeMetrics(log, query);
    expect(m.items).toMatchObject({ presented: 2, responded: 1, abandoned: 1, skipped: 0, timedOut: 0 });
  });

  it('filters difficulty per item when the level changed within a session', () => {
    const s = session({ difficulty: 1 });
    const log: ActivityLog = {
      sessions: [s],
      attempts: [attempt(s, 0, { difficulty: 1 }), attempt(s, 1, { difficulty: 2 }), attempt(s, 2, { difficulty: 2 })]
    };
    const level2 = computeMetrics(log, { ...query, difficulty: 2 });
    expect(level2.sessions.started).toBe(1);
    expect(level2.items.presented).toBe(2);
    expect(computeMetrics(log, { ...query, difficulty: 3 }).sessions.started).toBe(0);
  });
});

describe('summarizeByActivity', () => {
  it('returns one summary per activity type that has sessions', () => {
    const a = session({ activity_type: 'photo_recall' });
    const b = session({ activity_type: 'pattern_sequence' });
    const rows = summarizeByActivity({ sessions: [a, b], attempts: [] }, query);
    expect(rows.map(r => r.activityType).sort()).toEqual(['pattern_sequence', 'photo_recall']);
  });
});

describe('compareFirstAttemptAccuracyToBaseline', () => {
  /** Builds one session per listed day with `items` items, `correct` of them right on the first try. */
  const sessionsOnDays = (days: string[], items: number, correct: number) => {
    const sessions: ActivitySession[] = [];
    const attempts: ActivityAttempt[] = [];
    for (const day of days) {
      const s = session({ started_at: `${day}T05:00:00.000Z` });
      sessions.push(s);
      for (let i = 0; i < items; i++) {
        attempts.push(attempt(s, i, { outcome: i < correct ? 'correct' : 'incorrect' }));
      }
    }
    return { sessions, attempts };
  };

  const opts = { patientId: P, activityType: 'photo_recall' as const, difficulty: 1, timeZone: TZ };

  it('computes the percentage-point change between non-overlapping windows', () => {
    const baseline = sessionsOnDays(['2026-09-01', '2026-09-03', '2026-09-05'], 5, 3); // 9/15 = 60%
    const current = sessionsOnDays(['2026-10-20', '2026-10-22', '2026-10-24'], 5, 4); // 12/15 = 80%
    const log = { sessions: [...baseline.sessions, ...current.sessions], attempts: [...baseline.attempts, ...current.attempts] };

    const r = compareFirstAttemptAccuracyToBaseline(log, { ...opts, asOf: '2026-10-25' });
    expect(r.status).toBe('calculated');
    expect(r.baseline.value).toBeCloseTo(0.6);
    expect(r.current.value).toBeCloseTo(0.8);
    expect(r.deltaPercentagePoints).toBeCloseTo(20);
    expect(r.baselineWindow).toEqual({ from: '2026-09-01', to: '2026-09-14' });
    expect(r.currentWindow).toEqual({ from: '2026-10-12', to: '2026-10-25' });
  });

  it('refuses to compare when windows overlap', () => {
    const data = sessionsOnDays(['2026-10-01', '2026-10-03', '2026-10-05', '2026-10-07'], 5, 4);
    const r = compareFirstAttemptAccuracyToBaseline(data, { ...opts, asOf: '2026-10-10' });
    expect(r.status).toBe('insufficient_data');
    expect(r.deltaPercentagePoints).toBeNull();
    expect(r.reason).toMatch(/overlap/i);
  });

  it('refuses to compare when a window is below the minimum sample', () => {
    const baseline = sessionsOnDays(['2026-09-01', '2026-09-03'], 5, 3); // only 2 sessions
    const current = sessionsOnDays(['2026-10-20', '2026-10-22', '2026-10-24'], 5, 4);
    const log = { sessions: [...baseline.sessions, ...current.sessions], attempts: [...baseline.attempts, ...current.attempts] };
    const r = compareFirstAttemptAccuracyToBaseline(log, { ...opts, asOf: '2026-10-25' });
    expect(r.status).toBe('insufficient_data');
    expect(r.reason).toContain(String(METRIC_RULES.MIN_BASELINE_SESSIONS));
  });

  it('reports no_data when the activity was never played', () => {
    const r = compareFirstAttemptAccuracyToBaseline({ sessions: [], attempts: [] }, { ...opts, asOf: '2026-10-25' });
    expect(r.status).toBe('no_data');
  });
});

describe('comparability filters', () => {
  it('filters by language, activity version and interrupted sessions', () => {
    const asV1 = session({ language: 'as' });
    const enV1 = session({ language: 'en' });
    const asV2 = session({ language: 'as', activity_version: 2 });
    const interrupted = session({ language: 'as', end_reason: 'interrupted' });
    const log: ActivityLog = { sessions: [asV1, enV1, asV2, interrupted], attempts: [] };
    expect(computeMetrics(log, { ...query, language: 'as' }).sessions.started).toBe(3);
    expect(computeMetrics(log, { ...query, language: 'as', activityVersion: 1 }).sessions.started).toBe(2);
    expect(computeMetrics(log, { ...query, language: 'as', activityVersion: 1, excludeInterrupted: true }).sessions.started).toBe(1);
  });
});
