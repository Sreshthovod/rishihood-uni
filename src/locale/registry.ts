import { SupportedLanguage } from '../types/sneha';
import { PATIENT_UI_TRANSLATIONS } from '../data/patientInterfaceTranslations';
import { ACTIVITY_TRANSLATIONS } from '../data/activityTranslations';
import { COMPANION_LANGUAGE_PACKS, TRANSLATIONS } from '../data/regionalTranslations';

/**
 * Locale pack registry: what each language can actually do in SNEHA.
 * Text capabilities are derived from the translation files that exist, so a pack can never
 * claim more than is shipped (tests in registry.test.ts check this, including audio files).
 * Speech output and recognition also depend on the device; see services/voiceService.ts.
 */

export const LOCALE_PACK_VERSION = '2026.10-prototype';

/** Languages that ship recorded audio for the patient voice questions (public/audio/*_<code>.mp3). */
export const PRERECORDED_AUDIO_LANGUAGES: readonly SupportedLanguage[] = ['as', 'en', 'hi', 'lus'];

type Script = 'Bengali-Assamese' | 'Devanagari' | 'Latin' | 'Tamil' | 'Telugu' | 'Kannada' | 'Gujarati' | 'Malayalam' | 'Meetei/Bengali';

const LANGUAGE_INFO: Record<SupportedLanguage, { englishName: string; nativeName: string; script: Script; bcp47: string }> = {
  as: { englishName: 'Assamese', nativeName: 'অসমীয়া', script: 'Bengali-Assamese', bcp47: 'as-IN' },
  lus: { englishName: 'Mizo', nativeName: 'Mizo ṭawng', script: 'Latin', bcp47: 'lus' },
  hi: { englishName: 'Hindi', nativeName: 'हिंदी', script: 'Devanagari', bcp47: 'hi-IN' },
  en: { englishName: 'English', nativeName: 'English', script: 'Latin', bcp47: 'en-IN' },
  mni: { englishName: 'Manipuri (Meiteilon)', nativeName: 'মৈতৈলোন্', script: 'Meetei/Bengali', bcp47: 'mni' },
  brx: { englishName: 'Bodo', nativeName: "बर'", script: 'Devanagari', bcp47: 'brx' },
  kha: { englishName: 'Khasi', nativeName: 'Ka Ktien Khasi', script: 'Latin', bcp47: 'kha' },
  ne: { englishName: 'Nepali', nativeName: 'नेपाली', script: 'Devanagari', bcp47: 'ne' },
  bn: { englishName: 'Bengali', nativeName: 'বাংলা', script: 'Bengali-Assamese', bcp47: 'bn-IN' },
  ta: { englishName: 'Tamil', nativeName: 'தமிழ்', script: 'Tamil', bcp47: 'ta-IN' },
  te: { englishName: 'Telugu', nativeName: 'తెలుగు', script: 'Telugu', bcp47: 'te-IN' },
  mr: { englishName: 'Marathi', nativeName: 'मराठी', script: 'Devanagari', bcp47: 'mr-IN' },
  kn: { englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', script: 'Kannada', bcp47: 'kn-IN' },
  gu: { englishName: 'Gujarati', nativeName: 'ગુજરાતી', script: 'Gujarati', bcp47: 'gu-IN' },
  ml: { englishName: 'Malayalam', nativeName: 'മലയാളം', script: 'Malayalam', bcp47: 'ml-IN' }
};

/**
 * How the browser recogniser is used for each language. "proxy" means a different language's
 * recogniser is used as an approximation; none of these have been tested with real speakers.
 */
const RECOGNITION: Record<SupportedLanguage, { tag: string; mode: 'native' | 'proxy' }> = {
  en: { tag: 'en-IN', mode: 'native' },
  hi: { tag: 'hi-IN', mode: 'native' },
  bn: { tag: 'bn-IN', mode: 'native' },
  ta: { tag: 'ta-IN', mode: 'native' },
  te: { tag: 'te-IN', mode: 'native' },
  mr: { tag: 'mr-IN', mode: 'native' },
  gu: { tag: 'gu-IN', mode: 'native' },
  kn: { tag: 'kn-IN', mode: 'native' },
  ml: { tag: 'ml-IN', mode: 'native' },
  ne: { tag: 'ne-NP', mode: 'native' },
  as: { tag: 'bn-IN', mode: 'proxy' },   // Bengali recogniser; Assamese shares the script, not all phonology
  mni: { tag: 'bn-IN', mode: 'proxy' },
  brx: { tag: 'hi-IN', mode: 'proxy' },
  lus: { tag: 'en-IN', mode: 'proxy' },  // Latin script; English recogniser
  kha: { tag: 'en-IN', mode: 'proxy' }
};

export interface LocalePack {
  code: SupportedLanguage;
  englishName: string;
  nativeName: string;
  script: Script;
  direction: 'ltr' | 'rtl';
  bcp47: string;
  version: string;
  /** No language content has had native-speaker or cultural review yet. */
  reviewStatus: 'prototype' | 'reviewed';
  text: {
    patientScreens: boolean;
    activityContent: boolean;
    companionPhrases: boolean;
    generalLabels: boolean;
    caregiverScreens: boolean;
  };
  speech: {
    recordedPrompts: boolean;
    /** Synthesised speech needs a matching voice on the device; checked at runtime. */
    synthesisTag: string;
    recognitionTag: string;
    recognitionMode: 'native' | 'proxy';
  };
  fallback: SupportedLanguage;
}

export type SupportLevel = 'usable' | 'partial' | 'not_available';

export const LOCALE_PACKS: Record<SupportedLanguage, LocalePack> = Object.fromEntries(
  (Object.keys(LANGUAGE_INFO) as SupportedLanguage[]).map(code => {
    const info = LANGUAGE_INFO[code];
    const pack: LocalePack = {
      code,
      ...info,
      direction: 'ltr',
      version: LOCALE_PACK_VERSION,
      reviewStatus: 'prototype',
      text: {
        patientScreens: code in PATIENT_UI_TRANSLATIONS,
        activityContent: code in ACTIVITY_TRANSLATIONS,
        companionPhrases: code in COMPANION_LANGUAGE_PACKS,
        generalLabels: code in TRANSLATIONS,
        caregiverScreens: code === 'en' // caregiver screens are written in English only
      },
      speech: {
        recordedPrompts: PRERECORDED_AUDIO_LANGUAGES.includes(code),
        synthesisTag: info.bcp47.includes('-') ? info.bcp47 : `${info.bcp47}-IN`,
        recognitionTag: RECOGNITION[code].tag,
        recognitionMode: RECOGNITION[code].mode
      },
      fallback: 'en'
    };
    return [code, pack];
  })
) as Record<SupportedLanguage, LocalePack>;

/**
 * "usable": patient screens and activities exist in this language.
 * "partial": only some text exists. Never "fully supported": nothing has been reviewed yet.
 */
export function supportLevel(pack: LocalePack): SupportLevel {
  if (pack.text.patientScreens && pack.text.activityContent) return 'usable';
  if (pack.text.patientScreens || pack.text.activityContent || pack.text.generalLabels) return 'partial';
  return 'not_available';
}

/** Languages offered in the selectors: those with patient screens and activities. */
export const SELECTABLE_LANGUAGES: SupportedLanguage[] = (Object.keys(LOCALE_PACKS) as SupportedLanguage[])
  .filter(code => supportLevel(LOCALE_PACKS[code]) === 'usable');

export function packFor(code: string | undefined | null): LocalePack {
  return (code && LOCALE_PACKS[code as SupportedLanguage]) || LOCALE_PACKS.en;
}
