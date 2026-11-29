import { describe, it, expect } from 'vitest';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { LOCALE_PACKS, PRERECORDED_AUDIO_LANGUAGES, SELECTABLE_LANGUAGES, packFor, supportLevel } from './registry';
import { normalizePreferences, preferencesFromLegacy } from './preferences';
import { getPatientUI, PATIENT_UI_TRANSLATIONS } from '../data/patientInterfaceTranslations';
import { SupportedLanguage } from '../types/sneha';

const audioFiles = readdirSync(join(__dirname, '..', '..', 'public', 'audio'));

describe('locale pack registry', () => {
  it('claims recorded audio only for languages whose files exist, and finds no unclaimed audio', () => {
    for (const pack of Object.values(LOCALE_PACKS)) {
      const files = audioFiles.filter(f => f.endsWith(`_${pack.code}.mp3`));
      expect(files.length > 0, `${pack.code} audio files`).toBe(pack.speech.recordedPrompts);
    }
    const langsWithAudio = new Set(audioFiles.map(f => f.replace(/^.*_([a-z]+)\.mp3$/, '$1')));
    expect([...langsWithAudio].sort()).toEqual([...PRERECORDED_AUDIO_LANGUAGES].sort());
  });

  it('gives every recorded-audio language the same set of prompts', () => {
    const promptsFor = (code: string) => audioFiles.filter(f => f.endsWith(`_${code}.mp3`)).map(f => f.replace(`_${code}.mp3`, '')).sort();
    const reference = promptsFor('en');
    for (const code of PRERECORDED_AUDIO_LANGUAGES) expect(promptsFor(code), code).toEqual(reference);
  });

  it('never calls a language fully supported: everything is unreviewed prototype content', () => {
    for (const pack of Object.values(LOCALE_PACKS)) {
      expect(pack.reviewStatus).toBe('prototype');
      expect(pack.direction).toBe('ltr'); // no right-to-left language is offered
      expect(pack.fallback).toBe('en');
    }
  });

  it('offers only languages that have both patient screens and activity content', () => {
    expect([...SELECTABLE_LANGUAGES].sort()).toEqual(['as', 'en', 'hi', 'lus']);
    for (const code of SELECTABLE_LANGUAGES) expect(supportLevel(LOCALE_PACKS[code])).toBe('usable');
    expect(supportLevel(LOCALE_PACKS.ta)).toBe('partial');
  });

  it('marks proxy speech recognition honestly', () => {
    expect(LOCALE_PACKS.as.speech).toMatchObject({ recognitionTag: 'bn-IN', recognitionMode: 'proxy' });
    expect(LOCALE_PACKS.lus.speech.recognitionMode).toBe('proxy');
    expect(LOCALE_PACKS.hi.speech.recognitionMode).toBe('native');
  });

  it('falls back to English for unknown codes', () => {
    expect(packFor('xx').code).toBe('en');
    expect(packFor(undefined).code).toBe('en');
  });
});

describe('patient screen text', () => {
  it('falls back to English, not Assamese, for languages without patient screens', () => {
    expect(getPatientUI('ta')).toBe(PATIENT_UI_TRANSLATIONS.en);
    expect(getPatientUI('xx')).toBe(PATIENT_UI_TRANSLATIONS.en);
  });

  it('has every English key in every selectable language (no silently missing labels)', () => {
    const enKeys = Object.keys(PATIENT_UI_TRANSLATIONS.en).sort();
    for (const code of SELECTABLE_LANGUAGES) {
      expect(Object.keys(PATIENT_UI_TRANSLATIONS[code]).sort(), code).toEqual(enKeys);
    }
  });

  it('keeps the current English wording (regression guard)', () => {
    const en = PATIENT_UI_TRANSLATIONS.en;
    expect(en.closeBtn).toBe('Close');
    expect(en.exitToSetupBtn).toBe('Exit to Caregiver Setup');
  });
});

describe('locale preferences', () => {
  it('starts all three settings from the legacy language on an existing install', () => {
    expect(preferencesFromLegacy('as')).toEqual({ version: 1, interfaceLanguage: 'as', voiceLanguage: 'as', speechRecognitionLanguage: 'as' });
    expect(preferencesFromLegacy('ta').interfaceLanguage).toBe('en');
  });

  it('keeps independent settings and repairs invalid stored values', () => {
    const stored = { version: 1, interfaceLanguage: 'en', voiceLanguage: 'as', speechRecognitionLanguage: 'klingon' };
    expect(normalizePreferences(stored, 'hi')).toEqual({ version: 1, interfaceLanguage: 'en', voiceLanguage: 'as', speechRecognitionLanguage: 'hi' });
    expect(normalizePreferences(null, undefined)).toEqual(preferencesFromLegacy('en'));
  });

  it('round-trips through JSON storage unchanged', () => {
    const prefs = { version: 1 as const, interfaceLanguage: 'hi' as SupportedLanguage, voiceLanguage: 'lus' as SupportedLanguage, speechRecognitionLanguage: 'en' as SupportedLanguage };
    expect(normalizePreferences(JSON.parse(JSON.stringify(prefs)), 'as')).toEqual(prefs);
  });
});
