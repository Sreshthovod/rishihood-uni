import React from 'react';
import { useSneha } from '../../context/SnehaContext';
import { SyncPill } from './SyncPill';
import { SUPPORTED_LANGUAGES } from '../../data/regionalTranslations';
import { SupportedLanguage } from '../../types/sneha';
import { 
  Globe, 
  Heart, 
  Mic, 
  ShieldCheck, 
  FileText, 
  Palette, 
  Sparkles,
  User,
  Settings,
  ArrowLeftRight
} from 'lucide-react';
import { REGIONAL_THEMES } from '../../data/regionalThemes';

export const Header: React.FC = () => {
  const { 
    mode, 
    setMode, 
    activeRole,
    setActiveRole,
    profile, 
    caregiverProfile,
    setLanguage, 
    currentTheme, 
    setShowThemeSelector 
  } = useSneha();

  const activeThemeMeta = REGIONAL_THEMES[currentTheme] || REGIONAL_THEMES.assam;
  const isPatientMode = mode === 'patient' || mode === 'activities';

  return (
    <header className="sticky top-0 z-40 bg-black/60 backdrop-blur-xl border-b border-white/20 px-3 sm:px-6 py-2.5 shadow-2xl select-none">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-3">
        
        {/* Brand & Dual Profile Identity Pill */}
        <div className="flex items-center justify-between w-full lg:w-auto gap-3">
          <div 
            onClick={() => setActiveRole('patient')}
            className="flex items-center gap-3 cursor-pointer group"
          >
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-br from-[var(--primary-color)] to-[var(--primary-soft)] border border-white/30 flex items-center justify-center text-white shadow-md group-hover:scale-105 transition">
              <Heart className="w-5 h-5 text-rose-300 fill-rose-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black tracking-tight text-white">
                  SNEHA
                </h1>
                <span className="text-[10px] font-extrabold px-2 py-0.5 bg-amber-400/20 text-amber-300 border border-amber-400/40 rounded-full">
                  Cognitive Care
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-white/80">
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  {isPatientMode ? 'Senior Patient Mode' : 'Caregiver Portal'}
                </span>
                {!isPatientMode && <SyncPill />}
              </div>
            </div>
          </div>

          {/* Quick Profile Role Switcher (Mobile) */}
          <div className="lg:hidden flex items-center gap-1.5">
            <button
              onClick={() => setActiveRole(isPatientMode ? 'caregiver' : 'patient')}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 shadow-sm transition ${
                isPatientMode
                  ? 'bg-[var(--primary-color)] text-white border-white/40'
                  : 'bg-amber-500/80 text-white border-amber-300/50'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{isPatientMode ? 'Caregiver' : 'Patient'}</span>
            </button>
          </div>
        </div>

        {/* Dual Profile Switcher Pill Banner (Desktop & Tablet) */}
        <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md shadow-inner">
          
          {/* Profile 1: Patient */}
          <button
            onClick={() => setActiveRole('patient')}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
              isPatientMode
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md ring-2 ring-amber-300/40'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
            title="Switch to Senior Patient View (Voice-first, simple, zero clutter)"
          >
            <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-xs">
              👴
            </div>
            <div className="text-left">
              <div className="leading-tight text-[11px] opacity-80 font-normal">Patient Profile</div>
              <div className="leading-tight font-extrabold">{profile.honorific || profile.name.split(' ')[0]}</div>
            </div>
          </button>

          {/* Profile 2: Caregiver */}
          <button
            onClick={() => setActiveRole('caregiver')}
            className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
              !isPatientMode
                ? 'bg-gradient-to-r from-[var(--primary-color)] to-[var(--primary-soft)] text-white shadow-md ring-2 ring-white/40'
                : 'text-white/70 hover:text-white hover:bg-white/10'
            }`}
            title="Switch to Caregiver Control Hub (Configure routine, theme, language & reminders for senior)"
          >
            <div className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-xs">
              🛡️
            </div>
            <div className="text-left">
              <div className="leading-tight text-[11px] opacity-80 font-normal">Caregiver Hub</div>
              <div className="leading-tight font-extrabold">{caregiverProfile.name.split(' ')[0]} (Sets all)</div>
            </div>
          </button>

        </div>

        {/* View Mode Navigators */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-black/40 border border-white/20 backdrop-blur-md">
          <button
            onClick={() => setMode('patient')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              mode === 'patient'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Voice</span>
          </button>

          <button
            onClick={() => setMode('activities')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              mode === 'activities'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-200" />
            <span>Activities</span>
          </button>

          <button
            onClick={() => setMode('caregiver')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              mode === 'caregiver'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Caregiver Setup</span>
          </button>

          <button
            onClick={() => setMode('doctor')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              mode === 'doctor'
                ? 'bg-[var(--primary-color)] text-white shadow-md'
                : 'text-white/70 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Clinical</span>
          </button>
        </div>

        {/* Desktop Action Controls (Language + Regional Theme) */}
        <div className="hidden lg:flex items-center gap-2">
          {/* Language Selector */}
          <div className="relative flex items-center">
            <Globe className="w-3.5 h-3.5 text-amber-300 absolute left-2.5 pointer-events-none" />
            <select
              value={profile.primaryLanguage}
              onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
              className="pl-8 pr-2 py-1.5 bg-black/60 hover:bg-black/70 border border-white/30 rounded-xl text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-400 cursor-pointer transition"
              title="Primary Spoken Language"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-slate-900 text-white">
                  {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          {/* Regional Cultural Theme Button */}
          <button
            onClick={() => setShowThemeSelector(true)}
            className="px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-black/50 hover:bg-black/70 text-amber-200 border border-amber-400/40 transition shadow-xs"
            title="Homeland Cultural Theme & Wallpaper"
          >
            <Palette className="w-3.5 h-3.5 text-amber-300" />
            <span>{activeThemeMeta.name}</span>
          </button>
        </div>

      </div>
    </header>
  );
};
