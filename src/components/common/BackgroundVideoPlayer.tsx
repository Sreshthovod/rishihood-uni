import React, { useState, useEffect } from 'react';
import { RegionalThemeConfig } from '../../types/regionalTheme';
import { Eye, EyeOff } from 'lucide-react';
import { voiceCommandService } from '../../services/voiceCommandService';
import { voiceService } from '../../services/voiceService';
import { useTimeOfDay } from './RegionalScene';
import { RegionalPhoto } from './RegionalPhoto';
import { DEFAULT_PATIENT_TIME_ZONE } from '../../domain/metrics';
import { REGIONAL_WALLPAPERS } from '../../data/regionalWallpapers';

interface BackgroundVideoPlayerProps {
  themeConfig: RegionalThemeConfig;
  highContrastMode?: boolean;
  disableVideo?: boolean;
  hideControls?: boolean;
  /** The patient's time zone: the photo is dimmed in their evening and night. */
  timeZone?: string;
}

/**
 * The regional background: a still photo of the selected region (RegionalPhoto).
 * The name is kept from when this played videos.
 */
export const BackgroundVideoPlayer: React.FC<BackgroundVideoPlayerProps> = ({
  themeConfig,
  highContrastMode = false,
  disableVideo = false,
  hideControls = false,
  timeZone = DEFAULT_PATIENT_TIME_ZONE
}) => {
  const [isVisible, setIsVisible] = useState<boolean>(true);
  const tod = useTimeOfDay(timeZone);

  // Voice commands
  useEffect(() => {
    // The background is a still photo now: "pause" has nothing to stop, "play" shows it again.
    voiceCommandService.registerGlobalHandler('pause_video', () => {
      voiceService.speak('The background is a still photo', 'en', 1.0);
    });
    voiceCommandService.registerGlobalHandler('play_video', () => {
      setIsVisible(true);
      voiceService.speak('Background visible', 'en', 1.0);
    });
    voiceCommandService.registerGlobalHandler('toggle_video', () => {
      setIsVisible(prev => {
        const next = !prev;
        voiceService.speak(next ? 'Background visible' : 'Background hidden', 'en', 1.0);
        return next;
      });
    });
  }, []);

  if (highContrastMode) return null;

  return (
    <>
      {isVisible && !disableVideo && <RegionalPhoto themeId={themeConfig.id} tod={tod} />}

      {/* Focused distraction-free dark background during memory recall */}
      {disableVideo && (
        <div
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            zIndex: -10,
            background: 'linear-gradient(135deg, #09121D 0%, #0F172A 50%, #080D1A 100%)',
            transition: 'all 0.5s ease'
          }}
        />
      )}

      {/* Plain pattern when the wallpaper is hidden */}
      {!isVisible && !disableVideo && (
        <div
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            zIndex: -10,
            backgroundImage: themeConfig.patternSvg,
            backgroundRepeat: 'repeat',
            backgroundSize: '80px 80px'
          }}
        />
      )}

      {/* Thin dark vignette — top & bottom edges only for text readability */}
      <div
        style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          zIndex: -9,
          pointerEvents: 'none',
          background: `linear-gradient(to bottom,
            rgba(0,0,0,0.45) 0%,
            rgba(0,0,0,0.0) 18%,
            rgba(0,0,0,0.0) 75%,
            rgba(0,0,0,0.55) 100%
          )`
        }}
      />

      {/* ── Floating controls pill – bottom left ── */}
      {!hideControls && !disableVideo && (
        <div
          style={{ position: 'fixed', bottom: 16, left: 16, zIndex: 40, pointerEvents: 'auto' }}
          className="flex items-center gap-2"
        >
        <div className="flex items-center gap-1.5 bg-black/60 backdrop-blur-md text-white text-xs font-semibold px-3 py-1.5 rounded-full border border-amber-400/70 shadow-xl">
          <span className="hidden sm:inline text-amber-100 font-bold max-w-[220px] truncate">
            {REGIONAL_WALLPAPERS[themeConfig.id]?.place ?? themeConfig.name}
          </span>

          {/* Show / Hide */}
          <button
            onClick={() => setIsVisible(v => !v)}
            className="p-1 rounded-full hover:bg-white/20 transition active:scale-95"
            title={isVisible ? 'Hide background' : 'Show background'}
          >
            {isVisible
              ? <EyeOff className="w-3.5 h-3.5 text-slate-300" />
              : <Eye    className="w-3.5 h-3.5 text-amber-300" />
            }
          </button>
        </div>
      </div>
      )}
    </>
  );
};
