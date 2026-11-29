import { describe, it, expect } from 'vitest';
import { createPauseDetector, DEFAULT_PAUSE } from './pauseDetector';
import { afterAnswer, afterSilence, itemId, startQuestion } from './conversation';
import { PHRASES } from '../../shared/voice/phrases';
import type { CheckedTurn } from '../../shared/voice/turn';

/** Feeds loudness samples every 100 ms: [level, durationMs] segments. */
function run(segments: [number, number][]) {
  const d = createPauseDetector(DEFAULT_PAUSE);
  let t = 0;
  for (const [level, ms] of segments) for (let i = 0; i < ms; i += 100) { d.push(level, t); t += 100; }
  return { state: d.state, at: t };
}

describe('pause detector', () => {
  it('ends an answer after a 2.5 s pause, not after a short breath', () => {
    expect(run([[0.005, 500], [0.2, 2000], [0.005, 1500], [0.2, 1000], [0.005, 2000]]).state).toBe('speaking');
    expect(run([[0.005, 500], [0.2, 2000], [0.005, 2600]]).state).toBe('done');
  });
  it('reports no answer after 12 s of quiet, and ignores a short click', () => {
    expect(run([[0.005, 5000], [0.3, 100], [0.005, 7100]]).state).toBe('no_speech');
  });
  it('stops at 25 s while still talking', () => {
    expect(run([[0.005, 500], [0.2, 25_000]]).state).toBe('max_length');
  });
  it('learns a noisy room as quiet', () => {
    expect(run([[0.06, 12_500]]).state).toBe('no_speech');
    expect(run([[0.06, 500], [0.4, 1500], [0.06, 2600]]).state).toBe('done');
  });
});

const turn = (over: Partial<CheckedTurn> = {}): CheckedTurn => ({
  transcript: 'She makes pitha.', understood: true, mood: 'positive', wantsToStop: false, reply: 'How lovely.', replySource: 'model',
  followUp: 'Which pitha?', mentions: [], notes: [], ...over
});

describe('conversation steps', () => {
  const p = PHRASES.en;
  it('reply, then up to two follow-ups, each its own recorded item, then the next question', () => {
    let q = startQuestion('rule:family:f1:en', false);
    let r = afterAnswer(q, turn(), p);
    expect(r.steps.map(s => s.type)).toEqual(['record', 'say', 'present_follow_up', 'listen']);
    expect(r.steps[2]).toMatchObject({ itemId: 'rule:family:f1:en#f1', text: 'Which pitha?' });
    q = r.state;
    r = afterAnswer(q, turn(), p);
    expect(itemId(r.state)).toBe('rule:family:f1:en#f2');
    r = afterAnswer(r.state, turn(), p);
    expect(r.steps.map(s => s.type)).toEqual(['record', 'say', 'next_question']);
  });

  it('one follow-up on a harder day', () => {
    const r = afterAnswer(startQuestion('q', true), turn(), p);
    const steps = afterAnswer(r.state, turn(), p).steps;
    expect(steps[steps.length - 1]).toEqual({ type: 'next_question' });
  });

  it('not understood: ask once more, then offer the on-screen answers; never recorded as wrong', () => {
    const q = startQuestion('q', false);
    const first = afterAnswer(q, turn({ understood: false, followUp: null }), p);
    expect(first.steps).toEqual([{ type: 'record', outcome: 'recognition_failed' }, { type: 'say', text: p.sayAgain }, { type: 'listen' }]);
    const second = afterAnswer(first.state, turn({ understood: false, followUp: null }), p);
    expect(second.steps.map(s => s.type)).toEqual(['record', 'say', 'offer_taps']);
    const outcomes = [...first.steps, ...second.steps].filter(s => s.type === 'record').map(s => (s as { outcome: string }).outcome);
    expect(outcomes).not.toContain('incorrect');
  });

  it('wanting to stop ends the conversation kindly; mentions become suggestions', () => {
    const r = afterAnswer(startQuestion('q', false), turn({ wantsToStop: true, mentions: [{ kind: 'person', name: 'Rina' }] }), p);
    expect(r.steps.map(s => s.type)).toEqual(['record', 'say', 'suggest_memories', 'say', 'end_conversation']);
  });

  it('silence: one gentle prompt, then timeout', () => {
    const q = startQuestion('q', false);
    const a = afterSilence(q, p);
    expect(a.steps).toEqual([{ type: 'say', text: p.noAnswer }, { type: 'listen' }]);
    expect(afterSilence(a.state, p).steps).toEqual([{ type: 'record', outcome: 'timeout' }, { type: 'offer_taps' }]);
  });
});
