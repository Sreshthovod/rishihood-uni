/**
 * Decides when the patient has finished speaking, from microphone loudness sampled ~every 100 ms.
 * Gentle timings for older speakers: an answer ends after a 2.5 s pause; nothing heard for 12 s means
 * no answer; recording stops at 25 s regardless. The quiet level is learned from the first moments,
 * so a noisy room is not mistaken for speech.
 */
export interface PauseOptions {
  endSilenceMs: number;
  noSpeechMs: number;
  maxMs: number;
  /** Speech must last this long to count (ignores clicks and coughs). */
  minSpeechMs: number;
}

export const DEFAULT_PAUSE: PauseOptions = { endSilenceMs: 2500, noSpeechMs: 12_000, maxMs: 25_000, minSpeechMs: 300 };

export type PauseState = 'waiting' | 'speaking' | 'done' | 'no_speech' | 'max_length';

export function createPauseDetector(opts: PauseOptions = DEFAULT_PAUSE) {
  let floor: number | null = null;
  const calibration: number[] = [];
  let speechSince: number | null = null;
  let heardSpeech = false;
  let lastLoud = 0;
  let state: PauseState = 'waiting';

  return {
    get state() { return state; },
    get heardSpeech() { return heardSpeech; },
    /** level: RMS loudness 0..1; t: ms since listening started. Returns the state after this sample. */
    push(level: number, t: number): PauseState {
      if (state === 'done' || state === 'no_speech' || state === 'max_length') return state;
      if (t < 300) { calibration.push(level); return state; }
      if (floor === null) floor = calibration.length ? calibration.reduce((a, b) => a + b, 0) / calibration.length : 0;
      const threshold = Math.max(0.02, floor * 3);
      const loud = level > threshold;
      if (loud) {
        lastLoud = t;
        if (speechSince === null) speechSince = t;
        if (t - speechSince >= opts.minSpeechMs) { heardSpeech = true; state = 'speaking'; }
      } else if (!heardSpeech) {
        speechSince = null;
      }
      if (t >= opts.maxMs) state = heardSpeech ? 'max_length' : 'no_speech';
      else if (heardSpeech && t - lastLoud >= opts.endSilenceMs) state = 'done';
      else if (!heardSpeech && t >= opts.noSpeechMs) state = 'no_speech';
      return state;
    }
  };
}
