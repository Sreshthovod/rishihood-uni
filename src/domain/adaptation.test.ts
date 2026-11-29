import { describe, it, expect } from 'vitest';
import { ADAPTATION_ALGORITHM, AdaptationInput, buildAdaptivePlan, ContextNote } from './adaptation';
import { ActivityAttempt, ActivityLog, ActivitySession } from './activityLog';
import { CognitiveActivityType } from '../types/sneha';

const TZ = 'Asia/Kolkata';
const P = 'patient-a';
const DATE = '2026-10-20';
const NOW = '2026-10-20T03:00:00.000Z'; // 08:30 IST

let seq = 0;
const session = (day: string, over: Partial<ActivitySession> = {}): ActivitySession => ({
  id: `s-${++seq}`,
  patient_id: P,
  activity_type: 'photo_recall',
  activity_version: 1,
  difficulty: 2,
  language: 'en',
  started_at: `${day}T04:00:00.000Z`,
  ended_at: `${day}T04:05:00.000Z`,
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

/** One session on `day` with `correct` right answers out of `total` first attempts. */
function played(log: ActivityLog, day: string, correct: number, total: number, over: Partial<ActivitySession> = {}, attemptOver: Partial<ActivityAttempt> = {}) {
  const s = session(day, over);
  log.sessions.push(s);
  for (let i = 0; i < total; i++) log.attempts.push(attempt(s, i, { outcome: i < correct ? 'correct' : 'incorrect', ...attemptOver }));
  return s;
}

const baseline: Record<CognitiveActivityType, number> = {
  photo_recall: 2, object_recognition: 2, pattern_sequence: 2, story_recall: 2, routine_recall: 1
};

const input = (log: ActivityLog, over: Partial<AdaptationInput> = {}): AdaptationInput => ({
  date: DATE, now: NOW, timeZone: TZ, patientId: P, voiceLanguage: 'en',
  photoCount: 3, routineSteps: 4,
  availableBuiltIn: { object_recognition: 5, pattern_sequence: 5, story_recall: 5 },
  baseline, notes: [], log, ...over
});

const note = (effect: ContextNote['effect'], observed_at: string | null = '2026-10-20T02:00:00.000Z'): ContextNote =>
  ({ id: `n-${++seq}`, observed_at, category: 'sleep', effect });

const photo = (plan: ReturnType<typeof buildAdaptivePlan>) => plan.levels.find(l => l.activityType === 'photo_recall')!;

const empty = (): ActivityLog => ({ sessions: [], attempts: [] });

describe('buildAdaptivePlan', () => {
  it('holds every level with no history, and says the context is unknown rather than fine', () => {
    const plan = buildAdaptivePlan(input(empty()));
    expect(plan.algorithm).toBe(ADAPTATION_ALGORITHM);
    expect(plan.context.state).toBe('unknown');
    expect(plan.context.explanation).toMatch(/does not know/);
    for (const l of plan.levels) {
      expect(l.change).toBe('hold');
      expect(l.todayLevel).toBe(baseline[l.activityType]);
    }
    expect(photo(plan).reasons[0]).toMatch(/Not enough comparable practice/);
    expect(plan.session).toMatchObject({ length: 'standard', games: 3 });
    expect(plan.activities[0].activityType).toBe('conversation');
    expect(plan.activities).toHaveLength(4);
  });

  it('steps up one level after consistently high accuracy over two days', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6);
    played(log, '2026-10-18', 6, 6);
    const p = photo(buildAdaptivePlan(input(log)));
    expect(p).toMatchObject({ change: 'up', baselineBefore: 2, baselineAfter: 3, todayLevel: 3 });
    expect(p.evidence).toMatchObject({ sessions: 2, days: 2, eligibleItems: 12, firstAttemptAccuracy: 1 });
  });

  it('steps down one level after consistently low accuracy', () => {
    const log = empty();
    played(log, '2026-10-17', 2, 6);
    played(log, '2026-10-18', 2, 6);
    const p = photo(buildAdaptivePlan(input(log)));
    expect(p).toMatchObject({ change: 'down', baselineAfter: 1 });
    expect(p.reasons.join(' ')).not.toMatch(/declin/i);
  });

  it('holds on mixed results', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6);
    played(log, '2026-10-18', 2, 6);
    expect(photo(buildAdaptivePlan(input(log))).change).toBe('hold');
  });

  it('never moves on a single day of practice, however good', () => {
    const log = empty();
    played(log, '2026-10-18', 6, 6);
    played(log, '2026-10-18', 6, 6, { started_at: '2026-10-18T09:00:00.000Z' });
    const p = photo(buildAdaptivePlan(input(log)));
    expect(p.change).toBe('hold');
    expect(p.evidence.days).toBe(1);
  });

  it('does not step up when a caregiver helped often', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6, {}, { hints_used: 1 });
    played(log, '2026-10-18', 6, 6, {}, { hints_used: 1 });
    expect(photo(buildAdaptivePlan(input(log))).change).toBe('hold');
  });

  it('ignores sessions in another language, an older version or another level', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6, { language: 'hi' });
    played(log, '2026-10-18', 6, 6, { activity_version: 0 });
    played(log, '2026-10-18', 6, 6, { difficulty: 1, started_at: '2026-10-18T09:00:00.000Z' });
    const p = photo(buildAdaptivePlan(input(log)));
    expect(p.change).toBe('hold');
    expect(p.reasons.join(' ')).toMatch(/not compared/);
  });

  it('leaves out interrupted sessions and a missing day', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6);
    played(log, '2026-10-18', 6, 6, { end_reason: 'interrupted', end_detail: 'app_closed_or_reloaded' });
    expect(photo(buildAdaptivePlan(input(log))).change).toBe('hold');
  });

  it('does not use today\'s sessions or sessions older than the window', () => {
    const log = empty();
    played(log, '2026-10-01', 6, 6);
    played(log, '2026-10-20', 6, 6);
    const plan = buildAdaptivePlan(input(log));
    expect(photo(plan).change).toBe('hold');
    expect(plan.inputs.sessionIds).toEqual([]);
  });

  it('a little effect: shorter, easier today only, breaks and early hints, and no step up', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6);
    played(log, '2026-10-18', 6, 6);
    const plan = buildAdaptivePlan(input(log, { notes: [note(1)] }));
    expect(plan.context.state).toBe('some_effect');
    expect(plan.session).toMatchObject({ length: 'short', games: 2, breaksOffered: true, hintsOfferedEarly: true });
    expect(plan.activities).toHaveLength(3);
    const p = photo(plan);
    expect(p).toMatchObject({ change: 'hold', baselineAfter: 2, todayLevel: 1, temporaryEasing: true });
    expect(plan.inputs.noteIds).toHaveLength(1);
  });

  it('a lot of effect: suggests rest with conversation only', () => {
    const plan = buildAdaptivePlan(input(empty(), { notes: [note(0), note(2)] }));
    expect(plan.context.state).toBe('strong_effect');
    expect(plan.session.length).toBe('rest_suggested');
    expect(plan.activities.map(a => a.activityType)).toEqual(['conversation']);
  });

  it('still steps down when a caregiver note says today is hard', () => {
    const log = empty();
    played(log, '2026-10-17', 1, 6);
    played(log, '2026-10-18', 1, 6);
    const p = photo(buildAdaptivePlan(input(log, { notes: [note(1)] })));
    expect(p).toMatchObject({ change: 'down', baselineAfter: 1, todayLevel: 1, temporaryEasing: false });
  });

  it('treats a note without a stated effect as unclear, and old or undated notes as missing', () => {
    expect(buildAdaptivePlan(input(empty(), { notes: [note(null)] })).context.state).toBe('not_stated');
    expect(buildAdaptivePlan(input(empty(), { notes: [note(0)] })).context.state).toBe('no_effect');
    const stale = [note(2, '2026-10-18T02:00:00.000Z'), note(2, null), note(2, '2026-10-21T02:00:00.000Z')];
    expect(buildAdaptivePlan(input(empty(), { notes: stale })).context.state).toBe('unknown');
  });

  it('a note without a stated effect blocks a step up', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6);
    played(log, '2026-10-18', 6, 6);
    expect(photo(buildAdaptivePlan(input(log, { notes: [note(null)] }))).change).toBe('hold');
  });

  it('does not count speech recognition failures as wrong, and adds a technical note', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6);
    played(log, '2026-10-18', 6, 6);
    const s = played(log, '2026-10-18', 0, 0, { started_at: '2026-10-18T09:00:00.000Z' });
    for (let i = 0; i < 6; i++) log.attempts.push(attempt(s, i, { outcome: 'recognition_failed', input_mode: 'voice', response_ms: null }));
    const plan = buildAdaptivePlan(input(log));
    expect(photo(plan).change).toBe('up');
    expect(plan.technicalNotes).toHaveLength(1);
    expect(plan.technicalNotes[0]).toMatch(/technical issue, not a sign of change/);
  });

  it('respects content exclusions and missing personal data', () => {
    const plan = buildAdaptivePlan(input(empty(), { photoCount: 0, availableBuiltIn: { object_recognition: 0, pattern_sequence: 5, story_recall: 5 } }));
    expect(plan.unavailable.map(u => u.activityType).sort()).toEqual(['object_recognition', 'photo_recall']);
    expect(plan.activities.map(a => a.activityType)).not.toContain('photo_recall');
    expect(photo(plan).reasons[0]).toMatch(/Not available today/);
  });

  it('offers an activity left early twice in a row after the others', () => {
    const log = empty();
    played(log, '2026-10-17', 0, 1, { activity_type: 'routine_recall', end_reason: 'abandoned', difficulty: 1 });
    played(log, '2026-10-18', 0, 1, { activity_type: 'routine_recall', end_reason: 'abandoned', difficulty: 1 });
    const plan = buildAdaptivePlan(input(log));
    expect(plan.deprioritised.map(d => d.activityType)).toEqual(['routine_recall']);
    expect(plan.activities.map(a => a.activityType)).not.toContain('routine_recall');
  });

  it('caps levels to the activity range', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6, { difficulty: 3 });
    played(log, '2026-10-18', 6, 6, { difficulty: 3 });
    const p = photo(buildAdaptivePlan(input(log, { baseline: { ...baseline, photo_recall: 3 } })));
    expect(p).toMatchObject({ change: 'hold', baselineAfter: 3 });
  });

  it('is deterministic: the same inputs give the same plan', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6);
    played(log, '2026-10-18', 4, 6, { activity_type: 'story_recall' });
    const a = buildAdaptivePlan(input(log, { notes: [note(1)] }));
    const b = buildAdaptivePlan(input({ sessions: [...log.sessions].reverse(), attempts: [...log.attempts].reverse() }, { notes: a.inputs.noteIds.map(id => ({ id, observed_at: '2026-10-20T02:00:00.000Z', category: 'sleep', effect: 1 })) }));
    expect(b).toEqual(a);
  });

  it('ignores other patients', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6, { patient_id: 'other' });
    played(log, '2026-10-18', 6, 6, { patient_id: 'other' });
    const plan = buildAdaptivePlan(input(log));
    expect(photo(plan).change).toBe('hold');
    expect(plan.inputs.sessionIds).toEqual([]);
  });
});

describe('levels decided once per day', () => {
  it('a plan rebuilt later the same day keeps the morning decision, but a new note can still ease today', () => {
    const log = empty();
    played(log, '2026-10-17', 6, 6);
    played(log, '2026-10-18', 6, 6);
    const morning = buildAdaptivePlan(input(log));
    expect(photo(morning)).toMatchObject({ change: 'up', todayLevel: 3 });
    const later = buildAdaptivePlan(input(log, { now: '2026-10-20T08:00:00.000Z', notes: [note(1, '2026-10-20T07:00:00.000Z')], decided: morning.levels }));
    expect(photo(later)).toMatchObject({ change: 'up', baselineAfter: 3, todayLevel: 2, temporaryEasing: true });
    const again = buildAdaptivePlan(input(log, { now: '2026-10-20T09:00:00.000Z', notes: [], decided: later.levels }));
    expect(photo(again)).toMatchObject({ todayLevel: 3, temporaryEasing: false });
    expect(photo(again).reasons.some(r => r.startsWith('For today only'))).toBe(false);
  });
});
