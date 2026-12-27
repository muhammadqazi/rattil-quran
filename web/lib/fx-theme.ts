/**
 * Rattil's palette for code that can't read CSS variables (the aurora shader, canvas).
 * Black, white and greys only; the glows are kept low so the effects stay quiet.
 * Keep in sync with app/[lang]/globals.css.
 */
export const theme = {
  bg: '#000000',
  surface: '#141414',
  elevated: '#1C1C1C',
  text: '#FFFFFF',
  muted: '#9A9A9A',
  /** The light the effects give off on black: a soft grey, not white. */
  primary: '#BFBFBF',
  primarySoft: '#8A8A8A',
  primaryMid: '#6B6B6B',
  /** Aurora stops on black. */
  primaryDeep: '#2A2A2A',
  primaryDeeper: '#1C1C1C',
  primaryShadow: '#141414',
} as const;

export const light = {
  bg: '#FFFFFF',
  surface: '#F5F5F5',
  elevated: '#FFFFFF',
  text: '#000000',
  muted: '#6B6B6B',
  primary: '#6B6B6B',
  primarySoft: '#BDBDBD',
  primaryMid: '#9A9A9A',
  /** Pale grey washes on white. */
  primaryDeep: '#E5E5E5',
  primaryDeeper: '#EEEEEE',
  primaryShadow: '#F5F5F5',
} as const;

export const auroraLight = [light.primaryDeep, light.bg, light.primarySoft] as const;
export const auroraDesktop = [theme.primaryDeep, theme.bg, theme.primaryDeeper] as const;
export const auroraMobile = [theme.primaryDeep, theme.primaryShadow, theme.primaryDeeper] as const;

export const rgb = {
  primary: '191,191,191',
  primaryDeep: '42,42,42',
  primaryDeeper: '28,28,28',
  dim: '154,154,154',
} as const;
