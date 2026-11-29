import React, { useEffect, useState } from 'react';
import { applyThemeAccent, themeAccent } from './domain/themeColors';
import { REGIONAL_WALLPAPERS } from './data/regionalWallpapers';
import { useAutoQuestions } from './hooks/useAutoQuestions';
import { SnehaProvider, useSneha } from './context/SnehaContext';
import { Header } from './components/common/Header';
import { CaregiverPrimarySetup } from './components/caregiver/CaregiverPrimarySetup';
import { PatientInterfaceContainer } from './components/patient/PatientInterfaceContainer';
import { CaregiverDashboard, DashboardSection } from './components/caregiver/CaregiverDashboard';
import { DoctorReport } from './components/clinical/DoctorReport';
import { RegionalThemeSelector } from './components/common/RegionalThemeSelector';
import { BackgroundVideoPlayer } from './components/common/BackgroundVideoPlayer';
import { SnehaSplashIntro } from './components/common/SnehaSplashIntro';
import { reloadToUpdate, usePwaState } from './services/pwa';
import { SyncProvider } from './services/sync/SyncProvider';
import { CaretakerSetupModal } from './components/caregiver/CaretakerSetupModal';
import { REGIONAL_THEMES } from './data/regionalThemes';
import { ArrowLeft } from 'lucide-react';
import { downloadLocalBackup } from './services/backupDownload';

const AppContent: React.FC = () => {
  const { 
    mode, 
    activeRole,
    profile, 
    currentTheme, 
    isMemoryRecallFocus,
    showThemeSelector, 
    setShowThemeSelector,
    showCaretakerSetup,
    setShowCaretakerSetup,
    isDemoPatient,
    exitDemoPatient,
    storageError,
    dismissStorageError
  } = useSneha();
  const pwa = usePwaState();

  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [showAdvancedDashboard, setShowAdvancedDashboard] = useState<boolean>(false);
  const [dashboardSection, setDashboardSection] = useState<DashboardSection | undefined>(undefined);

  // Gemini questions for the next session, refreshed in the background (services/autoQuestions.ts)
  useAutoQuestions();

  const themeConfig = REGIONAL_THEMES[currentTheme] || REGIONAL_THEMES.assam;
  // Colours from the region's wallpaper photo become the app's accents (header, main buttons, highlights)
  useEffect(() => {
    applyThemeAccent(document.documentElement, themeAccent(REGIONAL_WALLPAPERS[themeConfig.id] ?? themeConfig));
  }, [themeConfig]);
  const isPatientInterface = activeRole === 'patient';

  return (
    <div 
      className={`min-h-screen flex flex-col relative ${profile.highContrastMode ? 'high-contrast-mode' : ''}`}
      style={{ background: 'transparent' }}
    >
      {/* 1. SNEHA Neural Welcome & Brand Intro Splash Animation */}
      {showSplash && (
        <SnehaSplashIntro onComplete={() => setShowSplash(false)} />
      )}

      {/* 2. Scenic Cultural Looping Background Video for Homeland Connection */}
      <BackgroundVideoPlayer 
        themeConfig={themeConfig} 
        highContrastMode={profile.highContrastMode}
        disableVideo={isMemoryRecallFocus}
        hideControls={isPatientInterface}
        timeZone={profile.timeZone}
      />

      {/* When in Patient Mode: HEADER AND ALL COMPLEX OPTIONS ARE REMOVED */}
      {!isPatientInterface && !showSplash && <Header />}

      {/* Local storage failure (caregiver views only) */}
      {!isPatientInterface && !showSplash && storageError && (
        <div role="alert" className="no-print bg-rose-600 text-white px-4 py-2 text-xs sm:text-sm font-bold flex flex-wrap items-center justify-center gap-3 relative z-10">
          <span>{storageError}</span>
          <button onClick={dismissStorageError} className="px-3 py-1 rounded-lg bg-white/20 text-white text-xs font-bold cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* New app version ready (caregiver views only; never interrupts a patient session) */}
      {!isPatientInterface && !showSplash && pwa.updateReady && (
        <div role="status" className="no-print bg-indigo-600 text-white px-4 py-2 text-xs sm:text-sm font-bold flex flex-wrap items-center justify-center gap-3 relative z-10">
          <span>A new version of SNEHA is ready.</span>
          <button onClick={() => reloadToUpdate()} className="px-3 py-1 rounded-lg bg-white/20 text-white text-xs font-bold cursor-pointer">
            Reload now
          </button>
        </div>
      )}

      {/* Synthetic demo patient banner (caregiver views only) */}
      {!isPatientInterface && !showSplash && isDemoPatient && (
        <div className="no-print bg-amber-300 text-amber-950 border-b-2 border-amber-500 px-4 py-2 text-xs sm:text-sm font-extrabold flex flex-wrap items-center justify-center gap-3 relative z-10">
          <span>Synthetic demo patient: all people and data shown are fictional.</span>
          <button
            onClick={() => {
              if (window.confirm('Leave the demo? This clears all demo data on this device and starts with an empty patient.')) {
                exitDemoPatient();
              }
            }}
            className="px-3 py-1 rounded-lg bg-amber-950 text-amber-100 text-xs font-bold cursor-pointer"
          >
            Exit demo
          </button>
        </div>
      )}

      {/* Main Content */}
      {!showSplash && (
        <main className={`flex-1 ${isPatientInterface ? 'p-0' : 'pb-24'}`}>
          {isPatientInterface ? (
            /* POP-UP PATIENT INTERFACE: Dedicated Conversation & Activities with SNEHA */
            <PatientInterfaceContainer />
          ) : mode === 'doctor' ? (
            <DoctorReport />
          ) : showAdvancedDashboard ? (
            <div className="space-y-4">
              <div className="max-w-6xl mx-auto px-4 pt-4">
                <button
                  onClick={() => setShowAdvancedDashboard(false)}
                  className="px-4 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white font-extrabold text-xs flex items-center gap-2 border border-white/25 transition backdrop-blur-md cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>← Back to Primary Caregiver Setup</span>
                </button>
              </div>
              <CaregiverDashboard key={dashboardSection ?? 'default'} initialSection={dashboardSection} />
            </div>
          ) : (
            /* CAREGIVER PRIMARY SETUP: Caregiver configures settings for the patient first */
            <CaregiverPrimarySetup 
              onOpenAdvancedDashboard={(section) => { setDashboardSection(section); setShowAdvancedDashboard(true); }} 
            />
          )}
        </main>
      )}

      {/* Modal Dialogs */}
      <CaretakerSetupModal
        isOpen={!showSplash && showCaretakerSetup}
        onClose={() => setShowCaretakerSetup(false)}
      />

      {showThemeSelector && (
        <RegionalThemeSelector onClose={() => setShowThemeSelector(false)} />
      )}

      {/* Footer is only shown in Caregiver administration mode, never to the patient */}
      {!isPatientInterface && !showSplash && (
        <footer className="no-print py-4 border-t border-white/20 bg-black/50 backdrop-blur-md text-center text-xs text-white">
          <div className="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <p className="font-semibold text-white">
              SNEHA • Specialized Neural Engagement &amp; Healthcare Assistant
            </p>
            <p className="flex items-center gap-1.5 justify-center text-white/80 text-[11px]">
              <span>Theme: <strong className="text-amber-300">{themeConfig.name}</strong> ({themeConfig.stateLabel})</span>
              <span>•</span>
              <span>Caregiver Setup Active</span>
              <span>•</span>
              <button
                onClick={() => {
                  downloadLocalBackup().catch(e => {
                    console.error('Backup export failed:', e);
                    window.alert('The backup could not be created on this device.');
                  });
                }}
                className="underline font-bold text-white hover:text-amber-300 cursor-pointer"
              >
                Download data backup
              </button>
            </p>
          </div>
        </footer>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <SnehaProvider>
      <SyncProvider>
        <AppContent />
      </SyncProvider>
    </SnehaProvider>
  );
};

export default App;
