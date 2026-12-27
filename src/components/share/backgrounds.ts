import type { Key } from '@/i18n';
import { createPersistedState } from '@/utils/persisted-state';

/**
 * The share card's eight backgrounds (ported from Scroll Ayah): four dark, four light. These are
 * the card's own palette, drawn into the saved image, so they don't follow the app theme.
 */
export const CARD_BACKGROUNDS = [
  { id: 'black', tone: 'dark', base: '#000000', label: 'read.share.bg.black' },
  { id: 'graphite', tone: 'dark', base: '#050505', linear: ['#2E2E2E', '#050505'], label: 'read.share.bg.graphite' },
  { id: 'moonlight', tone: 'dark', base: '#000000', glow: '#4A4A4A', label: 'read.share.bg.moonlight' },
  { id: 'patternDark', tone: 'dark', base: '#000000', pattern: 0.16, label: 'read.share.bg.patternDark' },
  { id: 'white', tone: 'light', base: '#FFFFFF', label: 'read.share.bg.white' },
  { id: 'paper', tone: 'light', base: '#F2EFE7', label: 'read.share.bg.paper' },
  { id: 'mist', tone: 'light', base: '#D9D9D9', linear: ['#FFFFFF', '#D9D9D9'], label: 'read.share.bg.mist' },
  { id: 'patternLight', tone: 'light', base: '#FFFFFF', pattern: 0.12, label: 'read.share.bg.patternLight' },
] as const satisfies readonly {
  id: string;
  tone: 'dark' | 'light';
  base: string;
  linear?: readonly [string, string];
  glow?: string;
  pattern?: number;
  label: Key;
}[];

export type CardBackgroundId = (typeof CARD_BACKGROUNDS)[number]['id'];
export type CardBackgroundSpec = {
  id: CardBackgroundId;
  tone: 'dark' | 'light';
  base: string;
  linear?: readonly [string, string];
  glow?: string;
  pattern?: number;
  label: Key;
};

export const cardBackground = (id: CardBackgroundId): CardBackgroundSpec =>
  CARD_BACKGROUNDS.find((b) => b.id === id) ?? CARD_BACKGROUNDS[0];

/** Edge of the small light swatches, so white ones show on a light page. */
export const SWATCH_EDGE = '#CFCFCF';

const isId = (v: unknown): v is CardBackgroundId => CARD_BACKGROUNDS.some((b) => b.id === v);

/** The last background and logo choice, kept for next time. */
export const shareBackground = createPersistedState<CardBackgroundId>('shareBackground', 'moonlight', isId);
export const shareLogo = createPersistedState<boolean>('shareLogo', true, (v): v is boolean => typeof v === 'boolean');
