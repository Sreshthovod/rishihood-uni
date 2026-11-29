import React, { useEffect, useState } from 'react';
import { useSneha } from '../../context/SnehaContext';
import { REGIONAL_THEMES } from '../../data/regionalThemes';
import { RegionalThemeId } from '../../types/regionalTheme';
import { SupportedLanguage } from '../../types/sneha';
import { CloudAccountCard } from './CloudAccountCard';
import { DashboardSection } from './CaregiverDashboard';
import { DayZeroChecklist } from './DayZeroChecklist';
import { TodayPlanCard } from './TodayPlanCard';
import { QuestionBankPanel } from './QuestionBankPanel';
import { LanguageSettingsPanel } from './LanguageSettingsPanel';
import { RemovedContentCard } from './RemovedContentCard';
import { SELECTABLE_LANGUAGES, LOCALE_PACKS } from '../../locale/registry';
import { 
  ShieldCheck, 
  User, 
  Sparkles, 
  Globe, 
  Palette, 
  Volume2, 
  Play, 
  Settings, 
  MessageSquare, 
  BrainCircuit, 
  Check, 
  Heart,
  Sliders,
  FileText,
  Clock,
  Pill
} from 'lucide-react';

interface CaregiverPrimarySetupProps {
  onOpenAdvancedDashboard: (section?: DashboardSection) => void;
}

export const CaregiverPrimarySetup: React.FC<CaregiverPrimarySetupProps> = ({ onOpenAdvancedDashboard }) => {
  const {
    profile,
    updateProfile,
    caregiverProfile,
    currentTheme,
    setRegionalTheme,
    setLanguage,
    launchPatientSession,
    sessionDurationSeconds,
    setSessionDurationSeconds,
    independentReminders,
    memoryBank,
    loadDemoPatient
  } = useSneha();
  const liveMemoryCount = memoryBank.filter(m => m.patient_id === profile.id && !m.deleted_at).length;

  // Local form state
  const [name, setName] = useState(profile.name);
  const [honorific, setHonorific] = useState(profile.honorific);
  const [primaryLang, setPrimaryLang] = useState<SupportedLanguage>(profile.primaryLanguage || 'as');
  const [themeId, setThemeId] = useState<RegionalThemeId>(currentTheme || 'assam');
  const [voiceSpeed, setVoiceSpeed] = useState<number>(profile.voiceSpeed || 0.95);
  const [sessionDuration, setSessionDuration] = useState<number>(sessionDurationSeconds || 60);
  const [saveToast, setSaveToast] = useState(false);

  // Re-sync the form when a different patient is loaded (e.g. the demo patient)
  useEffect(() => {
    setName(profile.name);
    setHonorific(profile.honorific);
    setPrimaryLang(profile.primaryLanguage);
    setThemeId(currentTheme);
    setVoiceSpeed(profile.voiceSpeed || 0.95);
  }, [profile.id]);

  // Keep the picker in step when the spoken language is changed elsewhere (e.g. the header menu)
  useEffect(() => {
    setPrimaryLang(profile.primaryLanguage);
  }, [profile.primaryLanguage]);

  const hasPatient = profile.name.trim().length > 0;
  const canLaunch = name.trim().length > 0;

  const selectedThemeMeta = REGIONAL_THEMES[themeId] || REGIONAL_THEMES.assam;

  const handleApplySettings = () => {
    updateProfile({
      name,
      honorific,
      primaryLanguage: primaryLang,
      voiceSpeed
    });
    setSessionDurationSeconds(sessionDuration);
    if (primaryLang !== profile.primaryLanguage) {
      setLanguage(primaryLang);
    }
    if (themeId !== currentTheme) {
      setRegionalTheme(themeId, false);
    }
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2500);
  };

  const handleLaunchPatient = () => {
    // Save latest configuration
    updateProfile({
      name,
      honorific,
      primaryLanguage: primaryLang,
      voiceSpeed
    });
    setSessionDurationSeconds(sessionDuration);
    if (primaryLang !== profile.primaryLanguage) {
      setLanguage(primaryLang);
    }
    if (themeId !== currentTheme) {
      setRegionalTheme(themeId, false);
    }

    // Launch patient experience with caregiver-configured session duration
    launchPatientSession(sessionDuration);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300">
      
      {/* ──────────────────────────────────────────
          TOP: CAREGIVER GATEWAY BANNER
         ────────────────────────────────────────── */}
      <div className="on-theme bg-gradient-to-r from-[var(--primary-color)] via-[var(--primary-soft)] to-[var(--primary-hover)] text-white p-6 sm:p-8 rounded-3xl shadow-2xl border border-white/25 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/25 border border-emerald-300/40 text-emerald-200 text-xs font-black uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>Caregiver Setup Gateway</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Configure &amp; Launch Senior Session
            </h1>
            <p className="text-xs sm:text-sm text-cyan-100 leading-relaxed">
              As the caregiver, select the primary settings and session timing (30 sec or 1 min) for <strong>{honorific || name}</strong>. Once launched, SNEHA will present a distraction-free, unified conversation and activity session.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-stretch gap-2.5">
            <button
              onClick={handleLaunchPatient}
              disabled={!canLaunch}
              title={canLaunch ? undefined : "Enter the patient's name first"}
              className="disabled:opacity-50 disabled:cursor-not-allowed px-6 py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-amber-950 font-black text-sm sm:text-base shadow-xl shadow-amber-500/30 flex items-center justify-center gap-3 transition transform active:scale-95 group cursor-pointer"
            >
              <Play className="w-5 h-5 fill-amber-950 text-amber-950 group-hover:scale-110 transition" />
              <span>Launch Patient Interface</span>
            </button>

            <button
              onClick={() => onOpenAdvancedDashboard()}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center justify-center gap-2 border border-white/20 transition cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>Open Detailed Caregiver Portal</span>
            </button>
          </div>
        </div>

        {/* Quick Guardian Pill */}
        <div className="mt-5 pt-4 border-t border-white/20 flex flex-wrap items-center justify-between gap-3 text-xs text-white/90">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Authorized Caregiver: <strong>{caregiverProfile.name}</strong> ({caregiverProfile.relation})</span>
          </div>
          <div className="flex items-center gap-4 text-white/75 text-[11px]">
            <span>Routine: <strong>{profile.routine?.length || 0} habits</strong></span>
            <span>•</span>
            <span>Reminders: <strong>{independentReminders?.length || 0} scheduled</strong></span>
            <span>•</span>
            <span>Memories: <strong>{liveMemoryCount} stories</strong></span>
          </div>
        </div>
      </div>

      {/* Empty state: no patient configured yet */}
      {!hasPatient && (
        <div className="p-5 rounded-2xl bg-white/95 border-2 border-dashed border-slate-300 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-black text-slate-900">No patient set up yet</p>
            <p className="text-xs text-slate-600 mt-1">
              Enter the patient's name and preferences below, then press Save. To explore SNEHA first, load the fictional demo patient.
            </p>
          </div>
          <button
            onClick={loadDemoPatient}
            className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-extrabold text-xs cursor-pointer whitespace-nowrap"
          >
            Load synthetic demo patient
          </button>
        </div>
      )}

      {hasPatient && <DayZeroChecklist onOpen={onOpenAdvancedDashboard} />}
      {hasPatient && <TodayPlanCard />}
      {hasPatient && <QuestionBankPanel />}

      {/* Success Notification */}
      {saveToast && (
        <div className="p-3.5 rounded-2xl bg-emerald-600 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-lg animate-in fade-in">
          <Check className="w-4 h-4 text-white" />
          <span>Primary settings saved and synchronized with SNEHA!</span>
        </div>
      )}

      {/* ──────────────────────────────────────────
          MAIN PRIMARY SETTINGS CARD
         ────────────────────────────────────────── */}
      <div className="bg-white/95 backdrop-blur-2xl border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-xl space-y-8">
        
        {/* SECTION 1: SENIOR IDENTITY */}
        <div>
          <div className="flex items-center gap-2 mb-4 text-slate-900 border-b border-slate-100 pb-3">
            <User className="w-5 h-5 text-[var(--primary-color)]" />
            <h2 className="text-base sm:text-lg font-black tracking-tight">
              1. Senior Identity &amp; Respectful Honorific
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                Patient Full Name *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Bhaben Chandra Baruah"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-2xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                Affectionate Honorific (SNEHA Addresses Them As) *
              </label>
              <div className="space-y-2">
                <input
                  type="text"
                  value={honorific}
                  onChange={(e) => setHonorific(e.target.value)}
                  placeholder="e.g. Deuta, Dada ji, Appa, Thatha, Ka Pu"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-2xl text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[var(--primary-color)]"
                />
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {['Deuta (দেউতা)', 'Dada ji (दादा जी)', 'Appa', 'Thatha', 'Aaji', 'Masi ji'].map(h => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHonorific(h.split(' ')[0])}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] transition"
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2: PRIMARY SPOKEN LANGUAGE */}
        <div>
          <div className="flex items-center gap-2 mb-4 text-slate-900 border-b border-slate-100 pb-3">
            <Globe className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base sm:text-lg font-black tracking-tight">
              2. Languages: Spoken Language, Screen Text and Listening
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
            {SELECTABLE_LANGUAGES.map((code) => {
              const l = { code, nativeName: LOCALE_PACKS[code].nativeName, name: LOCALE_PACKS[code].englishName };
              const isSelected = primaryLang === l.code;
              return (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setPrimaryLang(l.code)}
                  className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between gap-1 cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-br from-[var(--primary-color)] to-[var(--primary-soft)] text-white border-[var(--primary-color)] shadow-md scale-102'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="text-xs font-black leading-tight">{l.nativeName}</span>
                  <span className={`text-[11px] ${isSelected ? 'text-cyan-200' : 'text-slate-500'}`}>
                    {l.name}
                  </span>
                </button>
              );
            })}
          </div>

          <LanguageSettingsPanel spokenLanguage={primaryLang} />
        </div>

        {/* SECTION 3: HOMELAND THEME & SCENIC VIDEO */}
        <div>
          <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 text-slate-900">
              <Palette className="w-5 h-5 text-amber-600" />
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                3. Homeland Cultural Theme &amp; Wallpaper
              </h2>
            </div>
            <span className="text-xs font-bold text-slate-500">
              Active: <strong className="text-[var(--primary-color)]">{selectedThemeMeta.name}</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Object.values(REGIONAL_THEMES).slice(0, 9).map((th) => {
              const isSelected = themeId === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => setThemeId(th.id)}
                  className={`p-4 rounded-2xl border text-left transition flex flex-col justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500 text-slate-900 shadow-md ring-2 ring-amber-400'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="font-extrabold text-xs sm:text-sm">{th.name}</span>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-800">
                      {th.stateLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 line-clamp-1 italic">
                    {th.culturalMotif}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* SECTION 4: SENSORY TUNING & STARTING FOCUS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {/* SNEHA Speaking Pace */}
          <div className="p-5 bg-slate-50 border border-slate-200 rounded-3xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Volume2 className="w-4 h-4 text-indigo-600" />
                <span>SNEHA Voice Speed</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-extrabold text-xs">
                {voiceSpeed}x Pace
              </span>
            </div>
            <input
              type="range"
              min="0.75"
              max="1.15"
              step="0.05"
              value={voiceSpeed}
              onChange={(e) => setVoiceSpeed(Number(e.target.value))}
              className="w-full accent-[var(--primary-color)] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-medium">
              <span>0.75x (Very Gentle / Calming)</span>
              <span>0.95x (Recommended)</span>
              <span>1.15x (Brisk)</span>
            </div>
          </div>

          {/* SNEHA Unified 3-Stage Session Flow (No Time Limit) */}
          <div className="p-5 bg-gradient-to-br from-amber-50/60 to-orange-50/60 border-2 border-amber-200/80 rounded-3xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>Unified Care Session Flow</span>
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 font-black text-[11px] border border-emerald-300">
                ✨ Zero Time Limit • Self-Paced
              </span>
            </div>
            
            <div className="grid grid-cols-3 gap-2 pt-1 text-left">
              <div className="p-2.5 rounded-2xl bg-white border border-amber-200 shadow-sm">
                <span className="text-[10px] font-black text-amber-800 uppercase block">Stage 1</span>
                <p className="text-xs font-bold text-slate-800 mt-0.5">3 Chat Qs</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Warm comfort</p>
              </div>

              <div className="p-2.5 rounded-2xl bg-white border border-purple-200 shadow-sm">
                <span className="text-[10px] font-black text-purple-800 uppercase block">Stage 2</span>
                <p className="text-xs font-bold text-slate-800 mt-0.5">Image Recall</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Focus mode</p>
              </div>

              <div className="p-2.5 rounded-2xl bg-white border border-emerald-200 shadow-sm">
                <span className="text-[10px] font-black text-emerald-800 uppercase block">Stage 3</span>
                <p className="text-xs font-bold text-slate-800 mt-0.5">Cultural Story</p>
                <p className="text-[10px] text-slate-500 mt-0.5">Reminiscence</p>
              </div>
            </div>

            <p className="text-[11px] text-amber-900 font-medium">
              Seniors enjoy a stress-free experience: answers advance automatically or at their own gentle pace.
            </p>
          </div>
        </div>

        {/* BOTTOM ACTION BAR */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-200">
          <button
            type="button"
            onClick={handleApplySettings}
            className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition cursor-pointer"
          >
            Save Settings Only
          </button>

          <button
            type="button"
            onClick={handleLaunchPatient}
            disabled={!canLaunch}
            title={canLaunch ? undefined : "Enter the patient's name first"}
            className="disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-500 hover:from-amber-300 hover:to-orange-300 text-amber-950 font-black text-sm sm:text-base shadow-xl shadow-amber-500/30 flex items-center justify-center gap-3 transition transform active:scale-95 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-amber-950 text-amber-950" />
            <span>Launch SNEHA for {honorific || name}</span>
          </button>
        </div>

      </div>

      <RemovedContentCard />

      <CloudAccountCard />

    </div>
  );
};
