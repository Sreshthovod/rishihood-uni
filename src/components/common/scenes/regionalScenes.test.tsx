import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { REGIONAL_THEMES } from '../../../data/regionalThemes';
import { REGIONAL_SCENES } from './regionalScenes';
import { RegionalScene } from '../RegionalScene';
import { contrast, readableOnWhiteText, themeAccent } from '../../../domain/themeColors';
import { timeOfDay, TimeOfDay } from '../../../domain/timeOfDay';
import { RegionalThemeId } from '../../../types/regionalTheme';

const ids = Object.keys(REGIONAL_THEMES) as RegionalThemeId[];
const TIMES: TimeOfDay[] = ['dawn', 'day', 'evening', 'night'];

describe('regional wallpapers', () => {
  it('every theme has its own scene with a description', () => {
    expect(ids).toHaveLength(15);
    for (const id of ids) {
      expect(REGIONAL_SCENES[id], id).toBeDefined();
      expect(REGIONAL_SCENES[id].title.length).toBeGreaterThan(10);
    }
    expect(new Set(ids.map(id => REGIONAL_SCENES[id].title)).size).toBe(15);
  });

  it('every scene draws at every time of day, with no broken shapes', () => {
    for (const id of ids) {
      for (const tod of TIMES) {
        const svg = renderToStaticMarkup(<RegionalScene themeId={id} tod={tod} />);
        expect(svg, `${id} ${tod}`).toContain(`data-theme="${id}"`);
        expect(svg, `${id} ${tod}`).toContain(`data-time-of-day="${tod}"`);
        expect(svg, `${id} ${tod}`).not.toMatch(/NaN|undefined|Infinity/);
        expect(svg.length).toBeGreaterThan(2000);
      }
    }
    expect(renderToStaticMarkup(<RegionalScene themeId="tamil" tod="night" />)).toContain('scene-twinkle');
    expect(renderToStaticMarkup(<RegionalScene themeId="tamil" tod="day" />)).not.toContain('scene-twinkle');
    expect(renderToStaticMarkup(<RegionalScene themeId="hindi" tod="day" paused />)).toContain('scene-paused');
  });

  it('follows the time of day in the patient time zone', () => {
    const at = (iso: string, tz = 'Asia/Kolkata') => timeOfDay(new Date(iso), tz);
    expect(at('2026-10-23T01:00:00Z')).toBe('dawn'); // 06:30 IST
    expect(at('2026-10-23T06:30:00Z')).toBe('day'); // 12:00 IST
    expect(at('2026-10-23T12:00:00Z')).toBe('evening'); // 17:30 IST
    expect(at('2026-10-23T16:30:00Z')).toBe('night'); // 22:00 IST
    expect(at('2026-10-23T12:00:00Z', 'Europe/London')).toBe('day'); // 13:00 BST
  });
});

describe('theme colours', () => {
  it('white text on every theme colour is readable (WCAG AA 4.5:1)', () => {
    for (const id of ids) {
      const a = themeAccent(REGIONAL_THEMES[id]);
      expect(contrast(a.primary, '#FFFFFF'), id).toBeGreaterThanOrEqual(4.5);
      expect(contrast(a.hover, '#FFFFFF'), id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps a colour that is already readable and darkens one that is not', () => {
    expect(readableOnWhiteText('#7E22CE')).toBe('#7E22CE');
    const teal = readableOnWhiteText('#0D9488');
    expect(teal).not.toBe('#0D9488');
    expect(contrast(teal, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });

  it('themes give the app different colours', () => {
    const primaries = new Set(ids.map(id => themeAccent(REGIONAL_THEMES[id]).primary));
    expect(primaries.size).toBeGreaterThanOrEqual(10);
  });
});
