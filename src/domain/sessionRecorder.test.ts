import { describe, it, expect, beforeEach } from 'vitest';
import { ActivitySessionRecorder, RecorderDeps, closeInterruptedSessions, findResumableSession } from './sessionRecorder';
import { ActivityAttempt, ActivitySession } from './activityLog';

let clock = 0;
let ids = 0;
let sessions: Map<string, ActivitySession>;
let attempts: ActivityAttempt[];

const deps = (): RecorderDeps => ({
  patientId: () => 'p1',
  language: () => 'as',
  now: () => clock,
  newId: () => `id-${++ids}`,
  saveSession: s => { sessions.set(s.id, { ...s }); },
  saveAttempt: a => { attempts.push(a); }
});

beforeEach(() => {
  clock = 1_000_000;
  ids = 0;
  sessions = new Map();
  attempts = [];
});

describe('ActivitySessionRecorder', () => {
  it('records wrong and right answers with attempt numbers, timings and hints', () => {
    const r = new ActivitySessionRecorder('object_recognition', deps());
    r.present('0:lamp', 'lamp', 1);
    clock += 3000;
    r.answer(false);
    r.hint();
    clock += 2000;
    r.answer(true);

    expect(attempts.map(a => [a.item_index, a.attempt_no, a.outcome, a.response_ms, a.hints_used])).toEqual([
      [0, 1, 'incorrect', 3000, 0],
      [0, 2, 'correct', 2000, 1]
    ]);
    expect(attempts[0]).toMatchObject({ patient_id: 'p1', content_id: 'lamp', difficulty: 1, input_mode: 'tap' });
    const [session] = [...sessions.values()];
    expect(session).toMatchObject({ activity_type: 'object_recognition', difficulty: 1, language: 'as', end_reason: null });
  });

  it('numbers items across the session and ignores re-presenting the same item', () => {
    const r = new ActivitySessionRecorder('routine_recall', deps());
    r.present('0:a', 'a', 1);
    r.present('0:a', 'a', 2); // e.g. difficulty changed after the answer, or a React effect re-ran
    r.answer(true);
    r.present('1:b', 'b', 2);
    r.answer(true);
    expect(attempts.map(a => [a.item_index, a.difficulty])).toEqual([[0, 1], [1, 2]]);
    expect(sessions.size).toBe(1);
  });

  it('does not store a session until something happens', () => {
    const r = new ActivitySessionRecorder('photo_recall', deps());
    r.present('0:x', 'x', 1);
    expect(sessions.size).toBe(0);
    r.dispose(); // left immediately (also what React StrictMode's test unmount looks like)
    expect(sessions.size).toBe(0);
    expect(attempts).toHaveLength(0);
  });

  it('marks the session completed', () => {
    const r = new ActivitySessionRecorder('story_recall', deps());
    r.present('0:q1', 'q1', 1);
    r.answer(true);
    clock += 500;
    r.complete();
    r.dispose();
    const [session] = [...sessions.values()];
    expect(session.end_reason).toBe('completed');
    expect(session.ended_at).toBe(new Date(clock).toISOString());
  });

  it('records abandonment, including an unanswered item on screen', () => {
    const r = new ActivitySessionRecorder('pattern_sequence', deps());
    r.present('0:p', 'p', 1);
    r.answer(true);
    r.present('1:q', 'q', 1);
    clock += 4000;
    r.dispose();
    const [session] = [...sessions.values()];
    expect(session.end_reason).toBe('abandoned');
    expect(attempts[attempts.length - 1]).toMatchObject({ item_index: 1, attempt_no: 1, outcome: 'abandoned', response_ms: null });
  });

  it('records a session left without any answer when the item was on screen long enough', () => {
    const r = new ActivitySessionRecorder('photo_recall', deps());
    r.present('0:x', 'x', 1);
    clock += 5000;
    r.dispose();
    expect([...sessions.values()][0].end_reason).toBe('abandoned');
    expect(attempts).toHaveLength(1);
    expect(attempts[0].outcome).toBe('abandoned');
  });

  it('does not add an abandoned attempt for an item that was already answered', () => {
    const r = new ActivitySessionRecorder('object_recognition', deps());
    r.present('0:a', 'a', 1);
    r.answer(false);
    r.dispose();
    expect(attempts.map(a => a.outcome)).toEqual(['incorrect']);
    expect([...sessions.values()][0].end_reason).toBe('abandoned');
  });

  it('starts a new session for "play again" after completion', () => {
    const r = new ActivitySessionRecorder('routine_recall', deps());
    r.present('0:a', 'a', 1);
    r.answer(true);
    r.complete();
    r.present('0:a', 'a', 1);
    r.answer(true);
    expect(sessions.size).toBe(2);
    expect(new Set(attempts.map(a => a.session_id)).size).toBe(2);
  });

  it('ignores further answers to an item already answered correctly', () => {
    const r = new ActivitySessionRecorder('pattern_sequence', deps());
    r.present('0:a', 'a', 1);
    r.answer(true, 'voice');
    r.answer(true, 'voice');
    r.answer(false);
    expect(attempts).toHaveLength(1);
  });

  it('records voice input mode and ignores answers before any item is shown', () => {
    const r = new ActivitySessionRecorder('object_recognition', deps());
    r.answer(true, 'voice');
    expect(attempts).toHaveLength(0);
    r.present('0:a', 'a', 1);
    r.answer(true, 'voice');
    expect(attempts[0].input_mode).toBe('voice');
  });
});

describe('closeInterruptedSessions', () => {
  it('closes sessions left open by a reload or closed app at their last answer time', () => {
    const open: ActivitySession = {
      id: 's1', patient_id: 'p1', activity_type: 'photo_recall', difficulty: 1, language: 'as',
      started_at: '2026-10-22T04:00:00.000Z', ended_at: null, end_reason: null
    };
    const closed: ActivitySession = { ...open, id: 's2', ended_at: '2026-10-22T04:10:00.000Z', end_reason: 'completed' };
    const last = { responded_at: '2026-10-22T04:03:00.000Z', session_id: 's1' } as ActivityAttempt;
    const earlier = { responded_at: '2026-10-22T04:01:00.000Z', session_id: 's1' } as ActivityAttempt;

    const updated = closeInterruptedSessions({ sessions: [open, closed], attempts: [earlier, last] }, Date.parse('2026-10-22T08:00:00.000Z'));
    expect(updated).toEqual([{ ...open, end_reason: 'interrupted', ended_at: '2026-10-22T04:03:00.000Z', end_detail: 'app_closed_or_reloaded' }]);
  });
});

describe('Prompt 6 recording', () => {
  it('records unscorable answers, recognition failures, skips and timeouts without marking them wrong', () => {
    const r = new ActivitySessionRecorder('conversation', deps());
    r.present('q0', 'cq-1', 1, 'v1');
    clock += 2000;
    r.respond('recognition_failed', { inputMode: 'voice', asrConfidence: 0.2 });
    clock += 3000;
    r.respond('unscorable', { inputMode: 'voice', asrConfidence: 0.91 });
    r.respond('unscorable', { inputMode: 'voice' }); // item already answered: ignored
    r.present('q1', 'cq-2', 1, 'v1');
    r.skip();
    r.present('q2', 'cq-3', 1, 'v1');
    r.timeout();
    expect(attempts.map(a => [a.item_index, a.attempt_no, a.outcome, a.content_version, a.asr_confidence])).toEqual([
      [0, 1, 'recognition_failed', 'v1', 0.2],
      [0, 2, 'unscorable', 'v1', 0.91],
      [1, 1, 'skipped', 'v1', null],
      [2, 1, 'timeout', 'v1', null]
    ]);
    expect(attempts[2].response_ms).toBeNull();
  });

  it('flags caregiver-assisted answers and offline recording', () => {
    let offline = true;
    const r = new ActivitySessionRecorder('object_recognition', { ...deps(), isOffline: () => offline });
    r.present('0', 'cup', 1);
    r.markCaregiverAssisted();
    r.answer(true);
    expect(attempts[0]).toMatchObject({ caregiver_assisted: true, was_offline: true });
    offline = false;
    r.present('1', 'comb', 1);
    r.answer(true);
    expect(attempts[1]).toMatchObject({ caregiver_assisted: false, was_offline: false });
  });

  it('does not count a break as response time', () => {
    const r = new ActivitySessionRecorder('pattern_sequence', deps());
    r.present('0', 'p', 1);
    clock += 1000;
    r.pause();
    clock += 60_000;
    r.resume();
    clock += 1500;
    r.answer(true);
    expect(attempts[0].response_ms).toBe(2500);
  });

  it('stores the activity version on the session', () => {
    const r = new ActivitySessionRecorder('story_recall', { ...deps(), activityVersion: 3 });
    r.present('0', 's', 1);
    r.answer(true);
    expect([...sessions.values()][0].activity_version).toBe(3);
  });

  it('continues a recent open session after a reload instead of starting a new one', () => {
    const open: ActivitySession = {
      id: 'old', patient_id: 'p1', activity_type: 'routine_recall', difficulty: 1, language: 'as',
      started_at: new Date(clock - 60_000).toISOString(), ended_at: null, end_reason: null
    };
    const log = { sessions: [open], attempts: [{ session_id: 'old', item_index: 2, responded_at: new Date(clock - 30_000).toISOString() } as ActivityAttempt] };
    const r = new ActivitySessionRecorder('routine_recall', { ...deps(), resume: () => findResumableSession(log, 'p1', 'routine_recall', clock) });
    r.present('x', 'next-item', 1);
    r.answer(true);
    expect(attempts[0]).toMatchObject({ session_id: 'old', item_index: 3 });
    expect(sessions.size).toBe(0); // the existing session is reused, not re-saved
  });
});

describe('findResumableSession', () => {
  const at = (ms: number) => new Date(ms).toISOString();
  const base: ActivitySession = { id: 's', patient_id: 'p1', activity_type: 'photo_recall', difficulty: 1, language: 'as', started_at: at(0), ended_at: null, end_reason: null };

  it('finds an open session of the same activity active within 30 minutes', () => {
    const log = { sessions: [base], attempts: [{ session_id: 's', item_index: 0, responded_at: at(10 * 60_000) } as ActivityAttempt] };
    expect(findResumableSession(log, 'p1', 'photo_recall', 30 * 60_000)).toMatchObject({ session: { id: 's' }, nextIndex: 1 });
  });

  it('ignores old, closed, other-activity and other-patient sessions', () => {
    const attemptsFor = (id: string) => [{ session_id: id, item_index: 0, responded_at: at(0) } as ActivityAttempt];
    const now = 31 * 60_000;
    expect(findResumableSession({ sessions: [base], attempts: attemptsFor('s') }, 'p1', 'photo_recall', now)).toBeNull();
    const closed = { ...base, end_reason: 'completed' as const };
    expect(findResumableSession({ sessions: [closed], attempts: [] }, 'p1', 'photo_recall', 60_000)).toBeNull();
    expect(findResumableSession({ sessions: [base], attempts: [] }, 'p1', 'story_recall', 60_000)).toBeNull();
    expect(findResumableSession({ sessions: [base], attempts: [] }, 'p2', 'photo_recall', 60_000)).toBeNull();
  });
});

describe('closeInterruptedSessions with recent sessions', () => {
  it('leaves sessions active in the last 30 minutes open so they can be resumed', () => {
    const recent: ActivitySession = { id: 'r', patient_id: 'p1', activity_type: 'photo_recall', difficulty: 1, language: 'as', started_at: new Date(100 * 60_000).toISOString(), ended_at: null, end_reason: null };
    const old: ActivitySession = { ...recent, id: 'o', started_at: new Date(0).toISOString() };
    const closed = closeInterruptedSessions({ sessions: [recent, old], attempts: [] }, 110 * 60_000);
    expect(closed.map(s => [s.id, s.end_reason, s.end_detail])).toEqual([['o', 'interrupted', 'app_closed_or_reloaded']]);
  });
});
