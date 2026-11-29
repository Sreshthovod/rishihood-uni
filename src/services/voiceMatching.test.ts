import { describe, it, expect } from 'vitest';
import { matchVoice, silentReadingMs } from './voiceMatching';

const voices = [
  { lang: 'en-US', name: 'Samantha' },
  { lang: 'en-IN', name: 'Google English India' },
  { lang: 'hi-IN', name: 'Lekha' },
  { lang: 'bn_IN', name: 'Bengali voice' }
];

describe('matchVoice', () => {
  it('prefers the exact regional voice of the same language', () => {
    expect(matchVoice(voices, 'en-IN')?.name).toBe('Google English India');
    expect(matchVoice(voices, 'hi-IN')?.name).toBe('Lekha');
  });

  it('returns null instead of borrowing another language\'s voice', () => {
    expect(matchVoice(voices, 'as-IN')).toBeNull(); // no Assamese voice; must not use Bengali or English
    expect(matchVoice(voices, 'lus-IN')).toBeNull();
  });

  it('accepts another region of the same language', () => {
    expect(matchVoice([{ lang: 'en-GB', name: 'Daniel' }], 'en-IN')?.name).toBe('Daniel');
  });

  it('allows reading time proportional to the text, within limits', () => {
    expect(silentReadingMs('short')).toBe(2500);
    expect(silentReadingMs('x'.repeat(100))).toBe(6000);
    expect(silentReadingMs('x'.repeat(1000))).toBe(8000);
  });
});
