import { describe, it, expect } from 'vitest';
import React from 'react';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { renderToStaticMarkup } from 'react-dom/server';
import { REGIONAL_THEMES } from './regionalThemes';
import { REGIONAL_WALLPAPERS, wallpaperCredit } from './regionalWallpapers';
import { RegionalPhoto } from '../components/common/RegionalPhoto';
import { RegionalThemeId } from '../types/regionalTheme';
import { contrast, themeAccent } from '../domain/themeColors';

const ids = Object.keys(REGIONAL_THEMES) as RegionalThemeId[];
const publicFile = (url: string) => join(__dirname, '../../public', url);

/** Width and height from a JPEG's start-of-frame marker. */
function jpegSize(path: string): { w: number; h: number } {
  const b = readFileSync(path);
  let i = 2;
  while (i < b.length) {
    const marker = b[i + 1];
    const len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc2) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  throw new Error(`no size in ${path}`);
}

describe('regional photo wallpapers', () => {
  it('every theme has its own photo, thumbnail and place name', () => {
    expect(ids).toHaveLength(15);
    for (const id of ids) {
      const w = REGIONAL_WALLPAPERS[id];
      expect(w, id).toBeDefined();
      expect(existsSync(publicFile(w.photo)), w.photo).toBe(true);
      expect(existsSync(publicFile(w.thumb)), w.thumb).toBe(true);
      expect(w.place.length, id).toBeGreaterThan(5);
    }
    expect(new Set(ids.map(id => REGIONAL_WALLPAPERS[id].photo)).size).toBe(15);
  });

  it('photos are sharp enough for a full screen and small enough to load quickly', () => {
    for (const id of ids) {
      const path = publicFile(REGIONAL_WALLPAPERS[id].photo);
      const { w, h } = jpegSize(path);
      expect(w, id).toBe(1920);
      expect(h, id).toBeGreaterThanOrEqual(850);
      expect(readFileSync(path).length, id).toBeLessThan(1_000_000);
    }
  });

  it('every photo has a free licence that allows this use, with its credit', () => {
    for (const id of ids) {
      const w = REGIONAL_WALLPAPERS[id];
      expect(w.licence, id).toMatch(/^(CC BY(-SA)? \d\.0|CC0)$/);
      expect(w.licenceUrl, id).toMatch(/^https:\/\/creativecommons\.org\//);
      expect(w.source, id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(w.author.length, id).toBeGreaterThan(1);
      expect(wallpaperCredit(w)).toBe(`Photo: ${w.place} · ${w.author} · ${w.licence}`);
    }
  });

  it('shows the photo with its credit, darker at night', () => {
    const day = renderToStaticMarkup(<RegionalPhoto themeId="meghalaya" tod="day" />);
    expect(day).toContain('src="/wallpapers/meghalaya.jpg"');
    expect(day).toContain('data-theme="meghalaya"');
    expect(day).toContain('Photo: Nohkalikai Falls, Cherrapunji · Kunal Dalui · CC BY-SA 3.0');
    expect(day).not.toContain('rgba(6, 16, 42');
    expect(renderToStaticMarkup(<RegionalPhoto themeId="meghalaya" tod="night" />)).toContain('rgba(6, 16, 42, 0.42)');
  });

  it('the app accent comes from the photo and keeps white text readable', () => {
    for (const id of ids) {
      const w = REGIONAL_WALLPAPERS[id];
      expect(w.primaryColor, id).toMatch(/^#[0-9A-F]{6}$/);
      expect(w.primaryColor, id).not.toBe(REGIONAL_THEMES[id].primaryColor);
      const a = themeAccent(w);
      expect(contrast(a.primary, '#FFFFFF'), id).toBeGreaterThanOrEqual(4.5);
      expect(contrast(a.hover, '#FFFFFF'), id).toBeGreaterThanOrEqual(4.5);
    }
    expect(new Set(ids.map(id => REGIONAL_WALLPAPERS[id].primaryColor)).size).toBe(15);
  });
});
