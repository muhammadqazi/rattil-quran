/**
 * Rattil Quran design tokens — the single source of truth for colour, type and spacing.
 * Screens and components read these through `useTheme()`; never hardcode hex values elsewhere.
 * Black and white only: the accent is the text colour, emphasis comes from weight, size and fill.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    /** 5.3:1 on white. */
    textSecondary: '#6B6B6B',
    /** Inactive tabs, hints. */
    textTertiary: '#9A9A9A',
    background: '#FFFFFF',
    /** Cards and panels: the page colour, set off by a 1px border. */
    backgroundElement: '#FFFFFF',
    /** Pressed and selected rows, input fields. */
    backgroundSelected: '#F5F5F5',
    surface: '#F5F5F5',
    /** Card and control borders. */
    hairline: '#E5E5E5',
    border: '#E5E5E5',
    /** Rules between list rows. */
    divider: '#EEEEEE',
    accent: '#000000',
    onAccent: '#FFFFFF',
    page: '#FFFFFF',
    pageText: '#000000',
    verseMarker: '#6B6B6B',
    /** Tint behind a selected or playing verse on the mushaf page. */
    verseHighlight: 'rgba(0, 0, 0, 0.07)',
    /** The word being recited, inside the highlighted verse. */
    wordHighlight: '#000000',
    /** Running translation text under the mushaf page. */
    translationText: '#6B6B6B',
    /** Translucent fill for floating reader controls. */
    chrome: 'rgba(255, 255, 255, 0.97)',
    /** Behind the selected tab in the tab bar (none: the tab is marked by colour alone). */
    tabActive: 'transparent',
    splashBackground: '#FFFFFF',
    splashLogo: '#000000',
    splashText: '#000000',
  },
  dark: {
    text: '#FFFFFF',
    /** 7.4:1 on black. */
    textSecondary: '#9A9A9A',
    textTertiary: '#6B6B6B',
    background: '#000000',
    backgroundElement: '#000000',
    backgroundSelected: '#141414',
    surface: '#141414',
    hairline: '#2A2A2A',
    border: '#2A2A2A',
    divider: '#1C1C1C',
    accent: '#FFFFFF',
    onAccent: '#000000',
    page: '#000000',
    pageText: '#FFFFFF',
    verseMarker: '#9A9A9A',
    /** Tint behind a selected or playing verse on the mushaf page. */
    verseHighlight: 'rgba(255, 255, 255, 0.12)',
    /** The word being recited, inside the highlighted verse. */
    wordHighlight: '#FFFFFF',
    /** Running translation text under the mushaf page. */
    translationText: '#9A9A9A',
    /** Translucent fill for floating reader controls. */
    chrome: 'rgba(0, 0, 0, 0.82)',
    /** Behind the selected tab in the tab bar (none: the tab is marked by colour alone). */
    tabActive: 'transparent',
    splashBackground: '#000000',
    splashLogo: '#FFFFFF',
    splashText: '#FFFFFF',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

/**
 * Reading tones: page colours the reader can switch to, applied over the app theme inside the
 * reader only. Sepia is warm paper by day and a candle-lit page at night.
 */
export const ReaderTones = {
  sepia: {
    light: {
      background: '#F3EAD6',
      backgroundElement: '#EADDC2',
      page: '#F3EAD6',
      pageText: '#3A2C1A',
      text: '#3A2C1A',
      textSecondary: '#7A6A52',
      translationText: '#5A4A33',
      verseMarker: '#8C6D3F',
      verseHighlight: 'rgba(140, 109, 63, 0.18)',
      wordHighlight: '#9A5B1E',
      hairline: '#E0D3B6',
      border: '#E0D3B6',
      divider: '#E0D3B6',
      surface: '#EADDC2',
      backgroundSelected: '#EADDC2',
      textTertiary: '#9A8A70',
      chrome: 'rgba(236, 225, 199, 0.97)',
    },
    dark: {
      background: '#1A140D',
      backgroundElement: '#2A2016',
      page: '#1A140D',
      pageText: '#E9D8B4',
      text: '#E9D8B4',
      textSecondary: '#A8977A',
      translationText: '#C9B590',
      verseMarker: '#C29A5B',
      verseHighlight: 'rgba(194, 154, 91, 0.22)',
      wordHighlight: '#F0C77A',
      hairline: '#3A2E1F',
      border: '#3A2E1F',
      divider: '#3A2E1F',
      surface: '#2A2016',
      backgroundSelected: '#2A2016',
      textTertiary: '#7E6F58',
      chrome: 'rgba(42, 33, 22, 0.88)',
    },
  },
} as const;
export type ReaderTone = 'default' | keyof typeof ReaderTones;

/**
 * Manrope for Latin interface text, one registered family per weight (Android ignores
 * `fontWeight` on custom fonts). Registered in the root layout.
 */
export const Manrope = {
  light: 'Manrope_300Light',
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
} as const;

/** The Manrope family for a CSS-style weight. */
export function manropeFor(weight: number): string {
  if (weight >= 700) return Manrope.bold;
  if (weight >= 600) return Manrope.semibold;
  if (weight >= 500) return Manrope.medium;
  if (weight >= 400) return Manrope.regular;
  return Manrope.light;
}

/**
 * Font roles. `serif` is kept as the role name for display titles and big numbers, now set in
 * Manrope Light. ThemedText turns `sans`/`serif`/`rounded` into the Manrope cut for the weight.
 */
export const Fonts = {
  sans: Manrope.regular,
  serif: Manrope.light,
  rounded: Manrope.regular,
  mono: Platform.select({ ios: 'ui-monospace', web: 'var(--font-mono)', default: 'monospace' }),
} as const;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  /** Screen edge margin */
  edge: 20,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  /** Cards. */
  card: 16,
  lg: 20,
  full: 9999,
} as const;

/** How long the reader's tap-revealed controls stay visible before fading out. */
export const ReaderControlsTimeoutMs = 4000;

export const MaxContentWidth = 960;
/** Narrow, centred columns (onboarding, small notices) stop growing here on iPad. */
export const MaxColumnWidth = 560;
