/**
 * The look of the app: one palette, locked by test/theme.test.tsx.
 */
export type Palette = {
  bg: string;
  card: string;
  ink: string;
  soft: string;
  line: string;
  moss: string;
  mossDark: string;
  mossTint: string;
  warn: string;
  warnTint: string;
  danger: string;
};

export type Theme = {
  colors: Palette;
};

export const COLORS: Palette = {
  bg: '#F6F4EE',
  card: '#FFFFFF',
  ink: '#1F2A1F',
  soft: '#5E6B5E',
  line: '#DCD8CC',
  moss: '#3E6B3A',
  mossDark: '#2C4F29',
  mossTint: '#E4EEDF',
  warn: '#9A5B00',
  warnTint: '#FFF1D6',
  danger: '#A33A2B',
};

/** The title screen's ground and its two accents. */
export const TITLE_BG = '#F0EBDD';
export const ACCENT = {
  deep: '#1E4D3B',
  gold: '#C9A227',
};

export const theme = (): Theme => ({ colors: COLORS });
