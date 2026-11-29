/**
 * App accent colours from a regional theme. The theme's colour is darkened, if needed, until white
 * text on it meets WCAG AA (4.5:1), so buttons and the header stay readable in every theme.
 */

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [0, 2, 4].map(i => parseInt(full.slice(i, i + 2), 16)) as Rgb;
};
const toHex = (rgb: Rgb) => `#${rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** WCAG relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Mix towards black (amount < 0) or white (amount > 0), 0..1. */
export function shade(hex: string, amount: number): string {
  const target = amount < 0 ? 0 : 255;
  const t = Math.abs(amount);
  return toHex(toRgb(hex).map(v => v + (target - v) * t) as Rgb);
}

/** The colour itself if white text on it is readable, else the first darker step that is. */
export function readableOnWhiteText(hex: string, min = 4.5): string {
  for (let step = 0; step <= 20; step++) {
    const c = shade(hex, -step * 0.05);
    if (contrast(c, '#FFFFFF') >= min) return c;
  }
  return '#000000';
}

export interface ThemeAccent {
  primary: string;
  hover: string;
  soft: string;
  light: string;
  accent: string;
}

/** CSS variables for the app's accents (see index.css: --primary-color, --primary-hover, --primary-soft, --primary-light, --theme-accent). */
export function themeAccent(theme: { primaryColor: string; accentColor: string }): ThemeAccent {
  const primary = readableOnWhiteText(theme.primaryColor);
  return {
    primary,
    hover: shade(primary, -0.25),
    soft: shade(primary, 0.25),
    light: shade(primary, 0.9),
    accent: theme.accentColor.toUpperCase()
  };
}

export function applyThemeAccent(root: HTMLElement, a: ThemeAccent): void {
  root.style.setProperty('--primary-color', a.primary);
  root.style.setProperty('--primary-hover', a.hover);
  root.style.setProperty('--primary-soft', a.soft);
  root.style.setProperty('--primary-light', a.light);
  root.style.setProperty('--theme-accent', a.accent);
}
