import React, { useEffect, useState } from 'react';
import { RegionalThemeId } from '../../types/regionalTheme';
import { timeOfDay, TimeOfDay } from '../../domain/timeOfDay';
import { REGIONAL_SCENES } from './scenes/regionalScenes';
import { H, Sky, SunMoon, W } from './scenes/sceneParts';

/** Dimming over the landscape for the part of the day. */
const SHADE: Record<TimeOfDay, { color: string; opacity: number }> = {
  dawn: { color: '#FF9A5A', opacity: 0.08 },
  day: { color: '#000000', opacity: 0 },
  evening: { color: '#4B2462', opacity: 0.22 },
  night: { color: '#06102A', opacity: 0.5 }
};

/** The time of day in the patient's time zone, checked every 5 minutes. */
export function useTimeOfDay(timeZone: string): TimeOfDay {
  const [tod, setTod] = useState(() => timeOfDay(new Date(), timeZone));
  useEffect(() => {
    setTod(timeOfDay(new Date(), timeZone));
    const t = setInterval(() => setTod(timeOfDay(new Date(), timeZone)), 5 * 60_000);
    return () => clearInterval(t);
  }, [timeZone]);
  return tod;
}

/** Full-screen illustrated wallpaper for a region. Fades in when the region changes. */
export const RegionalScene: React.FC<{ themeId: RegionalThemeId; tod: TimeOfDay; paused?: boolean }> = ({ themeId, tod, paused = false }) => {
  const scene = REGIONAL_SCENES[themeId] ?? REGIONAL_SCENES.assam;
  const shade = SHADE[tod];
  return (
    <svg
      key={`${themeId}-${tod}`}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMax slice"
      className={`regional-scene scene-fade-in${paused ? ' scene-paused' : ''}`}
      data-testid="regional-scene"
      data-theme={themeId}
      data-time-of-day={tod}
      role="img"
      aria-label={`Background: ${scene.title}`}
      style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: -10, pointerEvents: 'none' }}
    >
      <Sky tod={tod} id={`sky-${themeId}`} />
      <SunMoon tod={tod} x={scene.sunX} />
      {scene.landscape(tod)}
      {shade.opacity > 0 && <rect width={W} height={H} fill={shade.color} opacity={shade.opacity} />}
      {scene.lights?.(tod)}
    </svg>
  );
};
