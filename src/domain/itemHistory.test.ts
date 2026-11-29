import { describe, it, expect } from 'vitest';
import { buildItemHistory, personaliseOrder, rotateQuestions, summariseOrder } from './itemHistory';
import { ActivityAttempt, ActivityLog, ActivitySession } from './activityLog';

const P = 'patient-a';
const TZ = 'Asia/Kolkata';
let seq = 0;

/** One session on `day` presenting the given items in order; each entry is [contentId, outcome, extra]. */
function session(log: ActivityLog, day: string, items: [string, ActivityAttempt['outcome'], Partial<ActivityAttempt>?][], over: Partial<ActivitySession> = {}) {
  const s: ActivitySession = {
    id: `s-${++seq}`, patient_id: P, activity_type: 'object_recognition', activity_version: 1, difficulty: 2, language: 'en',
    started_at: `${day}T04:00:00.000Z`, ended_at: `${day}T04:05:00.000Z`, end_reason: 'completed', ...over
  };
  log.sessions.push(s);
  items.forEach(([contentId, outcome, extra], i) => {
    log.attempts.push({
      id: `a-${++seq}`, session_id: s.id, patient_id: s.patient_id, item_index: i, attempt_no: 1, content_id: contentId, difficulty: 2,
      outcome, response_ms: 2000, hints_used: 0, input_mode: 'tap', asr_confidence: null, responded_at: `${day}T04:0${i}:00.000Z`, ...extra
    });
  });
  return s;
}
const empty = (): ActivityLog => ({ sessions: [], attempts: [] });
const history = (log: ActivityLog, keyOf?: (id: string) => string, activityType: ActivitySession['activity_type'] = 'object_recognition') =>
  buildItemHistory(log, { patientId: P, timeZone: TZ, activityType, keyOf });
const POOL = ['cup', 'umbrella', 'comb', 'lamp', 'drum'];
const order = (log: ActivityLog, today: string, count = 3, mode: 'standard' | 'easier' = 'standard') =>
  personaliseOrder(POOL, history(log), { today, count, mode });

describe('item history', () => {
  it('right first time moves an item up; needing a clue or a second try sends it back to box 1', () => {
    const log = empty();
    session(log, '2026-10-10', [['cup', 'correct'], ['umbrella', 'correct', { hints_used: 1 }], ['comb', 'incorrect']]);
    session(log, '2026-10-12', [['cup', 'correct']]);
    const h = history(log);
    expect(h.get('cup')).toMatchObject({ box: 3, lastResult: 'known', lastAssessedDay: '2026-10-12', timesShown: 2 });
    expect(h.get('umbrella')).toMatchObject({ box: 1, lastResult: 'practice' });
    expect(h.get('comb')).toMatchObject({ box: 1, lastResult: 'practice' });
  });

  it('speech-recognition failures, caregiver help, timeouts and skips do not count either way', () => {
    const log = empty();
    session(log, '2026-10-10', [['cup', 'correct']]);
    session(log, '2026-10-11', [['cup', 'recognition_failed', { input_mode: 'voice' }], ['umbrella', 'incorrect', { caregiver_assisted: true }], ['comb', 'skipped']]);
    const h = history(log);
    expect(h.get('cup')).toMatchObject({ box: 2, lastAssessedDay: '2026-10-10', lastNotUnderstood: true, lastShownDay: '2026-10-11' });
    expect(h.get('umbrella')).toMatchObject({ box: 0, lastResult: null });
    expect(h.get('comb')).toMatchObject({ box: 0, lastResult: null });
  });

  it('counts each day once: several right answers on one day move up one box', () => {
    const log = empty();
    session(log, '2026-10-10', [['cup', 'correct'], ['cup', 'correct']]);
    session(log, '2026-10-10', [['cup', 'correct']], { started_at: '2026-10-10T09:00:00.000Z' });
    expect(history(log).get('cup')!.box).toBe(2);
    // a mixed day counts as practice
    session(log, '2026-10-11', [['umbrella', 'correct'], ['umbrella', 'incorrect']]);
    expect(history(log).get('umbrella')!.lastResult).toBe('practice');
  });

  it('uses the patient day, ignores other patients, other activities and technical failures, and counts duplicates once', () => {
    const log = empty();
    // 19:00 UTC on 9 Oct is 00:30 on 10 Oct in India
    const s = session(log, '2026-10-09', [['cup', 'correct', { responded_at: '2026-10-09T19:00:00.000Z' }]]);
    log.attempts.push({ ...log.attempts[log.attempts.length - 1] });
    session(log, '2026-10-10', [['umbrella', 'correct']], { patient_id: 'other' });
    session(log, '2026-10-10', [['comb', 'correct']], { activity_type: 'pattern_sequence' });
    session(log, '2026-10-10', [['lamp', 'incorrect']], { end_reason: 'technical_error' });
    const h = history(log);
    expect(h.get('cup')).toMatchObject({ lastShownDay: '2026-10-10', timesShown: 1 });
    expect([...h.keys()]).toEqual(['cup']);
    expect(s.id).toBeTruthy();
  });

  it('groups story questions by story with keyOf', () => {
    const log = empty();
    session(log, '2026-10-10', [['story-1#0', 'correct'], ['story-1#1', 'incorrect']], { activity_type: 'story_recall' });
    const h = history(log, id => id.split('#')[0], 'story_recall');
    expect(h.get('story-1')).toMatchObject({ lastResult: 'practice', timesShown: 2 });
  });
});

describe('personalised order', () => {
  it('with no history keeps the usual order and marks everything new', () => {
    const items = order(empty(), '2026-10-11');
    expect(items.map(i => i.id)).toEqual(POOL);
    expect(items.every(i => i.group === 'new' && !i.suggestHint)).toBe(true);
  });

  it('brings back yesterday\'s tricky items first with an early clue, then new ones; familiar ones wait', () => {
    const log = empty();
    session(log, '2026-10-10', [['cup', 'correct'], ['umbrella', 'incorrect'], ['comb', 'correct', { hints_used: 1 }]]);
    const items = order(log, '2026-10-11');
    expect(items.map(i => [i.id, i.group])).toEqual([
      ['umbrella', 'practice'], ['comb', 'practice'], ['lamp', 'new'], ['drum', 'new'], ['cup', 'later']
    ]);
    expect(items[0]).toMatchObject({ suggestHint: true, reason: expect.stringContaining('needed a clue') });
    expect(items.map(i => i.reason).join(' ')).not.toMatch(/wrong|fail/i);
  });

  it('a familiar item returns for review when its gap has passed', () => {
    const log = empty();
    session(log, '2026-10-10', [['cup', 'correct'], ['umbrella', 'correct'], ['comb', 'correct'], ['lamp', 'correct'], ['drum', 'correct']]);
    expect(order(log, '2026-10-11').every(i => i.group === 'later')).toBe(true);
    expect(order(log, '2026-10-12').every(i => i.group === 'review')).toBe(true); // box 2 → due after 2 days
  });

  it('keeps sessions encouraging: at most half are practice items', () => {
    const log = empty();
    session(log, '2026-10-10', [['cup', 'incorrect'], ['umbrella', 'incorrect'], ['comb', 'incorrect'], ['lamp', 'incorrect'], ['drum', 'correct']]);
    const first3 = order(log, '2026-10-11', 3).slice(0, 3);
    expect(first3.filter(i => i.group === 'practice')).toHaveLength(2);
    expect(first3[2].group).not.toBe('practice');
  });

  it('on a harder day (caregiver note) puts familiar items first and allows one practice item', () => {
    const log = empty();
    session(log, '2026-10-08', [['cup', 'correct'], ['umbrella', 'correct']]);
    session(log, '2026-10-10', [['comb', 'incorrect'], ['lamp', 'incorrect']]);
    const items = order(log, '2026-10-11', 3, 'easier');
    expect(items.slice(0, 2).map(i => i.id).sort()).toEqual(['cup', 'umbrella']);
    expect(items.filter(i => i.group === 'practice').map(i => i.id).slice(0, 1)).toEqual(['comb']);
    expect(items.findIndex(i => i.id === 'comb')).toBe(2);
  });

  it('items already shown today go last, so "play again" brings something different', () => {
    const log = empty();
    session(log, '2026-10-11', [['cup', 'incorrect']]);
    const items = order(log, '2026-10-11');
    expect(items[items.length - 1]).toMatchObject({ id: 'cup', group: 'shown_today' });
  });

  it('is deterministic and only orders the items it is given (exclusions stay out)', () => {
    const log = empty();
    session(log, '2026-10-10', [['cup', 'incorrect'], ['comb', 'correct']]);
    const a = personaliseOrder(['comb', 'lamp'], history(log), { today: '2026-10-11', count: 2, mode: 'standard' });
    const b = personaliseOrder(['comb', 'lamp'], history(log), { today: '2026-10-11', count: 2, mode: 'standard' });
    expect(a).toEqual(b);
    expect(a.map(i => i.id)).toEqual(['lamp', 'comb']);
  });

  it('summarises for the caregiver', () => {
    const log = empty();
    session(log, '2026-10-10', [['cup', 'incorrect']]);
    expect(summariseOrder(order(log, '2026-10-11').slice(0, 3))).toBe('practising 1 again (a clue is offered early), 2 new');
  });
});

describe('conversation question rotation', () => {
  it('asks least recently asked first, and later the ones not understood last time', () => {
    const log = empty();
    session(log, '2026-10-10', [['q2', 'unscorable'], ['q3', 'recognition_failed', { input_mode: 'voice' }]], { activity_type: 'conversation' });
    session(log, '2026-10-11', [['q4', 'unscorable']], { activity_type: 'conversation' });
    const h = history(log, undefined, 'conversation');
    expect(rotateQuestions(['q2', 'q3', 'q4', 'q5'], h, '2026-10-12')).toEqual(['q5', 'q2', 'q4', 'q3']);
  });
});

describe('synthetic Day 0 → 2 journey', () => {
  it('the next day brings back the object that needed a clue first, and treats caregiver-helped photos as not yet assessed', async () => {
    const { buildSyntheticJourney, JOURNEY_PATIENT_ID } = await import('../fixtures/journey');
    const { log } = buildSyntheticJourney();
    const objects = buildItemHistory(log, { patientId: JOURNEY_PATIENT_ID, timeZone: TZ, activityType: 'object_recognition' });
    // Day 1: cup wrong then right with a clue, umbrella right first time, comb skipped
    expect(objects.get('obj-ne-tea-cup')).toMatchObject({ lastResult: 'practice', box: 1 });
    expect(objects.get('obj-ne-umbrella')).toMatchObject({ lastResult: 'known', box: 2 });
    expect(objects.get('obj-ne-comb')).toMatchObject({ lastResult: null });
    const day = objects.get('obj-ne-tea-cup')!.lastAssessedDay!;
    const [y, m, d] = day.split('-').map(Number);
    const nextDay = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
    const pool = ['obj-ne-tea-cup', 'obj-ne-umbrella', 'obj-ne-comb', 'obj-1', 'obj-2'];
    const next = personaliseOrder(pool, objects, { today: nextDay, count: 3, mode: 'standard' });
    // never-shown objects come before the skipped one (least recently seen first)
    expect(next.slice(0, 3).map(i => [i.id, i.group])).toEqual([['obj-ne-tea-cup', 'practice'], ['obj-1', 'new'], ['obj-2', 'new']]);
    expect(next.find(i => i.id === 'obj-ne-comb')!.group).toBe('new');
    expect(next[0].suggestHint).toBe(true);
    expect(next.find(i => i.id === 'obj-ne-umbrella')!.group).toBe('later');

    const photos = buildItemHistory(log, { patientId: JOURNEY_PATIENT_ID, timeZone: TZ, activityType: 'photo_recall' });
    expect([...photos.values()].every(h => h.lastResult === null)).toBe(true); // answered with caregiver help
  });
});
