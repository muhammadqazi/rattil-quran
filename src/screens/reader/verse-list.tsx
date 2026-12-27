import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { playerState, recitedWord } from '@/audio/player';
import { Loader } from '@/components/loader';
import { ThemedText } from '@/components/themed-text';
import { Manrope, Radius, Spacing } from '@/constants/theme';
import { getHeader, getSurah, TOTAL_PAGES } from '@/data/quran-db';
import { pageVerseKeys } from '@/data/translations';
import { useTheme } from '@/hooks/use-theme';
import { useTranslation } from '@/hooks/use-translation';
import { useT } from '@/i18n';
import { SurahHeader } from '@/screens/reader/mushaf-page';
import { pageFontFamily, usePageFont } from '@/utils/page-fonts';
import { ARABIC_SIZES, arabicSize, scaled, TRANSLATION_SIZES, translationSize, useReadingScale } from '@/utils/reader-prefs';

type Glyph = { page: number; code: string; end: boolean; position: number };

/**
 * Verse-by-verse reading for one mushaf page: each ayah in the mushaf's own glyphs, then
 * its meaning. Long-press a verse for its sheet; tap anywhere to show the controls.
 */
export function VerseList({
  page,
  basmala,
  highlight,
  onVerseLongPress,
  onTap,
  followWord,
  onFollowVerse,
  onWordPress,
  selectedWord,
}: {
  page: number;
  basmala: string;
  highlight: string | null;
  onVerseLongPress: (verseKey: string) => void;
  onTap: () => void;
  /** Light up the word being recited. */
  followWord?: boolean;
  /** A tap on a word, to show its meaning. */
  onWordPress?: (verseKey: string, position: number, page: number) => void;
  /** The word whose meaning is showing, as `verse#position`. */
  selectedWord?: string | null;
  /** Called with a verse's offset (from the top of this list) when the recitation reaches it. */
  onFollowVerse?: (y: number) => void;
}) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const [width, setWidth] = useState(0);
  const keys = useMemo(() => pageVerseKeys(db, page), [db, page]);
  const translation = useTranslation(keys);
  const scale = useReadingScale();
  const arabic = scaled(ARABIC_SIZES[arabicSize.useValue()], scale);
  const meaning = scaled(TRANSLATION_SIZES[translationSize.useValue()], scale);

  const glyphs = useMemo(() => {
    const map = new Map<string, Glyph[]>();
    if (!keys.length) return map;
    const rows = db.getAllSync<{ verse_key: string; page: number; code: string; is_end: number; position: number }>(
      `SELECT verse_key, page, code, is_end, position FROM words WHERE verse_key IN (${keys.map(() => '?').join(',')}) ORDER BY seq`,
      ...keys,
    );
    for (const r of rows) {
      if (!map.has(r.verse_key)) map.set(r.verse_key, []);
      map.get(r.verse_key)!.push({ page: r.page, code: r.code, end: r.is_end === 1, position: r.position });
    }
    return map;
  }, [db, keys]);

  // A verse can run onto the next page, whose font is then needed too.
  const thisFont = usePageFont(page);
  const nextFont = usePageFont(Math.min(page + 1, TOTAL_PAGES));
  const needsNext = useMemo(() => [...glyphs.values()].some((g) => g.some((w) => w.page !== page)), [glyphs, page]);
  const fontsReady = thisFont.state === 'ready' && (!needsNext || nextFont.state === 'ready');
  const recited = recitedWord.useSelect((w) =>
    followWord && w && keys.includes(w.key) ? `${w.key}#${w.position}` : null,
  );
  // Where each verse sits in the list, so the recited one can be scrolled into view.
  const offsets = useRef(new Map<string, number>());
  const recitedVerse = playerState.useSelect((st) =>
    followWord && st.timed && st.status === 'playing' && st.verseKey && keys.includes(st.verseKey) ? st.verseKey : null,
  );
  useEffect(() => {
    const y = recitedVerse ? offsets.current.get(recitedVerse) : undefined;
    if (y !== undefined) onFollowVerse?.(y);
  }, [recitedVerse, onFollowVerse]);
  const byKey = useMemo(() => new Map(translation.verses.map((v) => [v.k, v.t])), [translation.verses]);
  // Surah names for each verse's reference line ("Al-Mulk 67:2").
  const names = useMemo(() => {
    const map = new Map<number, string>();
    for (const k of keys) {
      const n = Number(k.split(':')[0]);
      if (!map.has(n)) map.set(n, getSurah(db, n).name);
    }
    return map;
  }, [db, keys]);

  if (!fontsReady) {
    return (
      <View style={styles.placeholder}>
        {thisFont.state === 'error' || nextFont.state === 'error' ? (
          <Pressable onPress={thisFont.state === 'error' ? thisFont.retry : nextFont.retry} accessibilityRole="button">
            <ThemedText themeColor="textSecondary" style={styles.center}>
              {t('reader.pageOfflineInline')}
            </ThemedText>
          </Pressable>
        ) : (
          <Loader color={colors.text} />
        )}
      </View>
    );
  }

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {keys.map((key, i) => {
        const [surahNo, ayah] = key.split(':').map(Number);
        const opensSurah = ayah === 1;
        const surah = opensSurah ? getSurah(db, surahNo) : null;
        const selected = highlight === key;
        return (
          <View
            key={key}
            onLayout={(e) => {
              offsets.current.set(key, e.nativeEvent.layout.y);
              // Opened mid-recitation: bring the verse into view once it has a position.
              if (key === recitedVerse) onFollowVerse?.(e.nativeEvent.layout.y);
            }}>
            {opensSurah && surah && width ? (
              <View style={styles.surahStart}>
                <SurahHeader surah={surah} art={getHeader(db, surahNo)} width={width} />
                {surahNo !== 1 && surahNo !== 9 ? (
                  <ThemedText
                    accessibilityLabel="Bismillah ir-Rahman ir-Rahim"
                    style={[styles.basmala, { fontFamily: pageFontFamily(1), color: colors.pageText }]}>
                    {basmala}
                  </ThemedText>
                ) : null}
              </View>
            ) : null}
            <Pressable
              onPress={onTap}
              onLongPress={() => onVerseLongPress(key)}
              delayLongPress={350}
              accessibilityLabel={t('reader.verseLabel', { key })}
              style={[
                styles.verse,
                i > 0 && !opensSurah && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
                selected && { backgroundColor: colors.verseHighlight, borderRadius: Radius.md },
              ]}>
              <View style={[styles.glyphs, { columnGap: arabic.fontSize * 0.22 }]}>
                {(glyphs.get(key) ?? []).map((g, j) => (
                  <ThemedText
                    key={j}
                    onPress={!g.end && onWordPress ? () => onWordPress(key, g.position, g.page) : undefined}
                    suppressHighlighting
                    style={{
                      backgroundColor: selectedWord === `${key}#${g.position}` ? colors.verseHighlight : undefined,
                      fontFamily: pageFontFamily(g.page),
                      fontSize: arabic.fontSize,
                      lineHeight: arabic.lineHeight,
                      color: g.end ? colors.verseMarker : recited === `${key}#${g.position}` ? colors.wordHighlight : colors.pageText,
                      // The recited word is underlined: in black and white its colour alone can't mark it.
                      textDecorationLine: recited === `${key}#${g.position}` ? 'underline' : 'none',
                    }}>
                    {g.code}
                  </ThemedText>
                ))}
              </View>
              {translation.status === 'ready' ? (
                <ThemedText
                  style={[
                    styles.meaning,
                    { fontSize: meaning.fontSize * 1.2, lineHeight: meaning.lineHeight * 1.25, color: colors.text },
                    translation.rtl ? styles.rtl : styles.ltr,
                  ]}>
                  {byKey.get(key) ?? ''}
                </ThemedText>
              ) : null}
              <ThemedText style={[styles.reference, { color: colors.textSecondary }]}>
                {names.get(surahNo)} {key}
              </ThemedText>
            </Pressable>
          </View>
        );
      })}
      {translation.status === 'downloading' ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.notice}>
          {t('reader.translationDownloading', { name: translation.name })}
        </ThemedText>
      ) : translation.status === 'error' ? (
        <Pressable onPress={translation.retry} accessibilityRole="button">
          <ThemedText type="small" themeColor="textSecondary" style={styles.notice}>
            {t('reader.translationFailed', { name: translation.name })}
          </ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    minHeight: 300,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  center: {
    textAlign: 'center',
  },
  surahStart: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
  },
  basmala: {
    fontSize: 26,
    lineHeight: 46,
    textAlign: 'center',
  },
  verse: {
    paddingVertical: Spacing.four,
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
  },
  glyphs: {
    direction: 'ltr',
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  meaning: {
    fontFamily: Manrope.medium,
    letterSpacing: -0.2,
  },
  reference: {
    fontFamily: Manrope.regular,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  // Translations are centred under the verse, in their own direction.
  ltr: {
    textAlign: 'center',
    writingDirection: 'ltr',
  },
  rtl: {
    fontFamily: undefined,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  notice: {
    textAlign: 'center',
    paddingVertical: Spacing.four,
  },
});
