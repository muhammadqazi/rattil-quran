import { useWindowDimensions } from 'react-native';
import Storage from 'expo-sqlite/kv-store';

import type { ReaderTone } from '@/constants/theme';
import { t, type Key } from '@/i18n';
import { createPersistedState } from '@/utils/persisted-state';

/** Pages the reader has bookmarked, newest first. */
export const bookmarks = createPersistedState<number[]>(
  'bookmarks',
  [],
  (v): v is number[] => Array.isArray(v) && v.every((n) => Number.isInteger(n) && n >= 1 && n <= 604),
);

export function toggleBookmark(page: number) {
  bookmarks.set((list) => (list.includes(page) ? list.filter((p) => p !== page) : [page, ...list]));
}

// ---- How the Quran is shown --------------------------------------------------------------

/**
 * - `mushaf`: the printed page only.
 * - `page`: the printed page with its translation (page by page).
 * - `verses`: verse by verse, each ayah followed by its translation.
 */
export type ReadingMode = 'mushaf' | 'page' | 'verses';
/** Where the translation sits beside a printed page. */
export type TranslationLayout = 'below' | 'side';
export type TextSize = 'small' | 'medium' | 'large';

const legacyShowTranslation = (() => {
  try {
    return Storage.getItemSync('showTranslation') !== 'false';
  } catch {
    return true;
  }
})();

export const readingMode = createPersistedState<ReadingMode>(
  'readingMode',
  legacyShowTranslation ? 'page' : 'mushaf', // default: the page with its translation below
  (v): v is ReadingMode => v === 'mushaf' || v === 'page' || v === 'verses',
);

export const translationLayout = createPersistedState<TranslationLayout>(
  'translationLayout',
  'below',
  (v): v is TranslationLayout => v === 'below' || v === 'side',
);

/** Mufti Taqi Usmani by default; downloaded on first launch (Pickthall is the offline fallback). */
export const DEFAULT_TRANSLATION = 84;

export const translationId = createPersistedState<number>(
  'translationId',
  DEFAULT_TRANSLATION,
  (v): v is number => typeof v === 'number' && Number.isInteger(v),
);

/** True once the reader has picked a reading style (the Quran tab asks until then). */
export const readingStyleChosen = createPersistedState<boolean>(
  'readingStyleChosen',
  true,
  (v): v is boolean => typeof v === 'boolean',
);

const isSize = (v: unknown): v is TextSize => v === 'small' || v === 'medium' || v === 'large';

export const TRANSLATION_SIZES: Record<TextSize, { fontSize: number; lineHeight: number }> = {
  small: { fontSize: 13.5, lineHeight: 20 },
  medium: { fontSize: 15, lineHeight: 22 },
  large: { fontSize: 17.5, lineHeight: 26 },
};
/** Kept for older call sites. */
export type TranslationSize = TextSize;

export const translationSize = createPersistedState<TextSize>('translationSize', 'medium', isSize);

/** Arabic size in verse-by-verse reading (the printed page always fits the screen). */
export const ARABIC_SIZES: Record<TextSize, { fontSize: number; lineHeight: number }> = {
  small: { fontSize: 22, lineHeight: 44 },
  medium: { fontSize: 27, lineHeight: 54 },
  large: { fontSize: 33, lineHeight: 64 },
};
export const arabicSize = createPersistedState<TextSize>('arabicSize', 'medium', isSize);

/** Reading text grows on wide screens (iPad) so the wider column doesn't look sparse; phones keep 1. */
export function useReadingScale() {
  return useWindowDimensions().width >= 700 ? 1.3 : 1;
}

/** A size's font size and line height multiplied by `scale`. */
export const scaled = (m: { fontSize: number; lineHeight: number }, scale: number) =>
  scale === 1 ? m : { fontSize: m.fontSize * scale, lineHeight: m.lineHeight * scale };

/** A reading mode with its title and subtitle in the app's language, read when shown. */
const mode = (key: ReadingMode) => ({
  key,
  get title() {
    return t(`common.mode.${key}.title` as Key);
  },
  get subtitle() {
    return t(`common.mode.${key}.subtitle` as Key);
  },
});

export const READING_MODES: { key: ReadingMode; readonly title: string; readonly subtitle: string }[] = [
  mode('mushaf'),
  mode('page'),
  mode('verses'),
];

/** Whether the reader has seen (or used) the "press and hold a verse" tip. */
export const verseTipSeen = createPersistedState<boolean>('verseTipSeen', false, (v): v is boolean => typeof v === 'boolean');

/** The reader's page tone (sepia is warm paper by day, a candle-lit page at night). */
export const readerTone = createPersistedState<ReaderTone>(
  'readerTone',
  'default',
  (v): v is ReaderTone => v === 'default' || v === 'sepia',
);
