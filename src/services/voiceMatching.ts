/** Voice selection rules, kept free of browser globals so they can be tested. */

export interface VoiceLike {
  lang: string;
  name: string;
}

const NATURAL_HINTS = ['natural', 'neural', 'online', 'google', 'india'];
const norm = (tag: string) => tag.replace('_', '-').toLowerCase();
const primary = (tag: string) => norm(tag).split('-')[0];

/**
 * A voice for exactly this language (same primary subtag, e.g. "hi" for "hi-IN"), preferring
 * an exact region match and natural-sounding voices. Returns null rather than borrowing a
 * voice from another language, which would mispronounce the text.
 */
export function matchVoice<V extends VoiceLike>(voices: readonly V[], tag: string): V | null {
  const candidates = voices.filter(v => primary(v.lang) === primary(tag));
  if (candidates.length === 0) return null;
  const score = (v: V) =>
    (norm(v.lang) === norm(tag) ? 2 : 0) + (NATURAL_HINTS.some(h => v.name.toLowerCase().includes(h)) ? 1 : 0);
  return [...candidates].sort((a, b) => score(b) - score(a))[0];
}

/** How long to leave on-screen text before moving on when it could not be spoken. */
export function silentReadingMs(text: string): number {
  return Math.min(8000, Math.max(2500, text.length * 60));
}
