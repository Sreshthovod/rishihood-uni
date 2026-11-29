import React, { useEffect, useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { LOCALE_PACKS, SELECTABLE_LANGUAGES, supportLevel } from '../../locale/registry';
import { voiceService } from '../../services/voiceService';
import { SupportedLanguage } from '../../types/sneha';

const label = (code: SupportedLanguage) => `${LOCALE_PACKS[code].nativeName} (${LOCALE_PACKS[code].englishName})`;

const Status: React.FC<{ ok: boolean | null; children: React.ReactNode }> = ({ ok, children }) => (
  <li className="flex items-start gap-2">
    <span aria-hidden className={ok === null ? 'text-slate-400' : ok ? 'text-emerald-600' : 'text-amber-600'}>
      {ok === null ? '…' : ok ? '✓' : '!'}
    </span>
    <span>{children}</span>
  </li>
);

/**
 * Screen-text and speech-recognition languages, set separately from the spoken language above,
 * with what each choice actually supports on this device.
 */
export const LanguageSettingsPanel: React.FC<{ spokenLanguage: SupportedLanguage }> = ({ spokenLanguage }) => {
  const { localePreferences, updateLocalePreferences } = useSneha();
  const [voiceAvailable, setVoiceAvailable] = useState<'yes' | 'no' | 'unknown'>('unknown');

  // The browser loads its voice list asynchronously; check again shortly after mounting.
  useEffect(() => {
    const check = () => setVoiceAvailable(voiceService.hasVoiceFor(spokenLanguage));
    check();
    const timer = setTimeout(check, 1200);
    return () => clearTimeout(timer);
  }, [spokenLanguage]);

  const screen = LOCALE_PACKS[localePreferences.interfaceLanguage];
  const spoken = LOCALE_PACKS[spokenLanguage];
  const listen = LOCALE_PACKS[localePreferences.speechRecognitionLanguage];
  const recognitionSupported = voiceService.isRecognitionSupported();
  const notOffered = (Object.keys(LOCALE_PACKS) as SupportedLanguage[]).filter(c => !SELECTABLE_LANGUAGES.includes(c));

  const selectClass = 'w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-2xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]';

  return (
    <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs text-slate-700">
      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
        <label className="block font-black text-slate-900 text-sm space-y-1">
          <span>Words on screen</span>
          <select
            className={selectClass}
            value={localePreferences.interfaceLanguage}
            onChange={e => updateLocalePreferences({ interfaceLanguage: e.target.value as SupportedLanguage })}
          >
            {SELECTABLE_LANGUAGES.map(code => <option key={code} value={code}>{label(code)}</option>)}
          </select>
        </label>
        <ul className="space-y-1">
          <Status ok={screen.text.patientScreens}>Patient screens translated</Status>
          <Status ok={screen.text.caregiverScreens}>Caregiver screens {screen.text.caregiverScreens ? 'translated' : 'are in English only'}</Status>
        </ul>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
        <p className="font-black text-slate-900 text-sm">SNEHA speaks: {label(spokenLanguage)}</p>
        <p className="text-slate-500">Chosen above. Activities use this language too.</p>
        <ul className="space-y-1">
          <Status ok={spoken.text.activityContent}>Activity content in this language</Status>
          <Status ok={spoken.speech.recordedPrompts}>Recorded voice for the main questions</Status>
          <Status ok={voiceAvailable === 'unknown' ? null : voiceAvailable === 'yes'}>
            {voiceAvailable === 'yes'
              ? 'A voice for this language is installed on this device'
              : voiceAvailable === 'no'
                ? 'No voice for this language on this device: other prompts appear as text only'
                : 'Checking this device for a voice…'}
          </Status>
        </ul>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
        <label className="block font-black text-slate-900 text-sm space-y-1">
          <span>SNEHA listens for</span>
          <select
            className={selectClass}
            value={localePreferences.speechRecognitionLanguage}
            onChange={e => updateLocalePreferences({ speechRecognitionLanguage: e.target.value as SupportedLanguage })}
          >
            {SELECTABLE_LANGUAGES.map(code => <option key={code} value={code}>{label(code)}</option>)}
          </select>
        </label>
        <ul className="space-y-1">
          <Status ok={recognitionSupported}>
            {recognitionSupported ? 'Speech recognition is available in this browser' : 'This browser cannot recognise speech: use the on-screen buttons'}
          </Status>
          <Status ok={listen.speech.recognitionMode === 'native'}>
            {listen.speech.recognitionMode === 'native'
              ? `Uses the ${listen.englishName} recogniser`
              : `No ${listen.englishName} recogniser exists: uses the ${LOCALE_PACKS[listen.speech.recognitionTag.slice(0, 2) as SupportedLanguage]?.englishName ?? listen.speech.recognitionTag} one as an approximation (not tested with ${listen.englishName} speakers)`}
          </Status>
        </ul>
        <p className="text-slate-500">The browser's speech service may send audio to its provider for processing.</p>
      </div>

      <p className="lg:col-span-3 text-slate-500">
        All language content is an unreviewed prototype and has not yet been checked by native speakers.
        {' '}Not offered yet (some text only): {notOffered.filter(c => supportLevel(LOCALE_PACKS[c]) === 'partial').map(c => LOCALE_PACKS[c].englishName).join(', ')}.
      </p>
    </div>
  );
};
