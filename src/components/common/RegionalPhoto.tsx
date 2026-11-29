import React, { useEffect, useState } from 'react';
import { RegionalThemeId } from '../../types/regionalTheme';
import { TimeOfDay } from '../../domain/timeOfDay';
import { REGIONAL_WALLPAPERS, wallpaperCredit } from '../../data/regionalWallpapers';
import { RegionalScene } from './RegionalScene';

/** Darker in the evening and at night, so the screen is calmer then. */
const SHADE: Record<TimeOfDay, number> = { dawn: 0.05, day: 0, evening: 0.2, night: 0.42 };

const FILL: React.CSSProperties = { position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: -10, pointerEvents: 'none' };

/**
 * Full-screen photo of the region (data/regionalWallpapers.ts). Fades in when the region
 * changes. If the photo cannot load (offline, first visit) the drawn scene is shown instead.
 */
export const RegionalPhoto: React.FC<{ themeId: RegionalThemeId; tod: TimeOfDay }> = ({ themeId, tod }) => {
  const wallpaper = REGIONAL_WALLPAPERS[themeId] ?? REGIONAL_WALLPAPERS.assam;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [themeId]);

  if (failed) return <RegionalScene themeId={themeId} tod={tod} paused />;

  return (
    <>
      <img
        key={themeId}
        src={wallpaper.photo}
        alt=""
        onError={() => setFailed(true)}
        className="scene-fade-in"
        data-testid="regional-photo"
        data-theme={themeId}
        data-time-of-day={tod}
        style={{ ...FILL, objectFit: 'cover', objectPosition: wallpaper.focus }}
      />
      {SHADE[tod] > 0 && <div style={{ ...FILL, background: `rgba(6, 16, 42, ${SHADE[tod]})` }} />}
      <a
        href={wallpaper.source}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="wallpaper-credit"
        title="About this photo (opens Wikimedia Commons)"
        className="fixed bottom-1 right-2 z-30 max-w-[70vw] truncate rounded px-1.5 py-0.5 text-[10px] leading-tight text-white/85 bg-black/45 hover:bg-black/70 hover:text-white"
      >
        {wallpaperCredit(wallpaper)}
      </a>
    </>
  );
};
