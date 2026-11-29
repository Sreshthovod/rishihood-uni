import { SupportedLanguage } from '../types/sneha';
import { SELECTABLE_LANGUAGES } from './registry';

/**
 * Caregiver-confirmed locale settings. Each is set independently: nothing here is inferred
 * from location, name, language or region, and changing one never changes another.
 */
export interface LocalePreferences {
  version: 1;
  /** Words on screen (buttons, headings, messages). */
  interfaceLanguage: SupportedLanguage;
  /** What SNEHA speaks, and the language of activity content. */
  voiceLanguage: SupportedLanguage;
  /** Language the speech recogniser listens for. */
  speechRecognitionLanguage: SupportedLanguage;
}

const isSelectable = (v: unknown): v is SupportedLanguage =>
  typeof v === 'string' && (SELECTABLE_LANGUAGES as string[]).includes(v);

/** First-run preferences for an existing install: carry over the single legacy language setting. */
export function preferencesFromLegacy(legacyLanguage: string | undefined): LocalePreferences {
  const lang = isSelectable(legacyLanguage) ? legacyLanguage : 'en';
  return { version: 1, interfaceLanguage: lang, voiceLanguage: lang, speechRecognitionLanguage: lang };
}

/** Validates stored preferences; any unknown or unsupported value falls back to the legacy language, then English. */
export function normalizePreferences(raw: unknown, legacyLanguage: string | undefined): LocalePreferences {
  const base = preferencesFromLegacy(legacyLanguage);
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  return {
    version: 1,
    interfaceLanguage: isSelectable(r.interfaceLanguage) ? r.interfaceLanguage : base.interfaceLanguage,
    voiceLanguage: isSelectable(r.voiceLanguage) ? r.voiceLanguage : base.voiceLanguage,
    speechRecognitionLanguage: isSelectable(r.speechRecognitionLanguage) ? r.speechRecognitionLanguage : base.speechRecognitionLanguage
  };
}
