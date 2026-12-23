/** The single place for colours, fonts and logo. Neutrals and accents follow the Ynov 2026 chart. */
import type { Color } from '../../partage/domain/catalog.ts';

export const THEME = {
  dark: '#0a0006',
  light: '#eaf0eb',
  accent: '#00eaff',
  highlight: '#eeff57',
  ground: '#1d1621',
  font: 'system-ui, sans-serif',
} as const;

export const CHARACTER_COLORS: Record<Color, string> = {
  rouge: '#ff1a1a',
  orange: '#ff8a1f',
  jaune: '#eeff57',
  vert: '#5affb6',
  bleu: '#4a8cff',
  violet: '#859cff',
  rose: '#ff84ef',
  marron: '#a9714b',
  gris: '#9b9aa3',
  blanc: '#ffffff',
};

/** Exposes the theme to the style sheets as custom properties. */
export function applyTheme(root: HTMLElement): void {
  for (const [name, value] of Object.entries(THEME)) root.style.setProperty(`--${name}`, value);
}
