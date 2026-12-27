import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useKeepAwake } from 'expo-keep-awake';
import { useSQLiteContext } from 'expo-sqlite';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View, type ListRenderItem, type ViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playerState, playVerse, recitedWord, togglePlay, verseSpan } from '@/audio/player';
import { DEFAULT_RECITER, findReciter, preferredReciterId } from '@/audio/reciters';
import { ThemedText } from '@/components/themed-text';
import { CircleButton, IconButton, Txt } from '@/components/ui';
import { Manrope, MaxColumnWidth } from '@/constants/theme';
import { getSurah } from '@/data/quran-db';
import { translationById } from '@/data/translations';
import { useVerseDetail } from '@/hooks/use-translation';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { ReadingOptionsSheet } from '@/screens/reader/reading-options';
import { VerseSheet } from '@/screens/reader/verse-sheet';
import { usePageFonts } from '@/screens/home/verse-text';
import { goBack } from '@/utils/navigation';
import { pageFontFamily } from '@/utils/page-fonts';
import { createPersistedState } from '@/utils/persisted-state';
import {
  ARABIC_SIZES,
  arabicSize,
  bookmarks,
  scaled,
  toggleBookmark,
  TRANSLATION_SIZES,
  translationId,
  translationSize,
  useReadingScale,
} from '@/utils/reader-prefs';

/** The verse last open here, so the screen comes back to it. */
const lastVerse = createPersistedState<string>('versesLast', '1:1', (v): v is string => typeof v === 'string' && /^\d+:\d+$/.test(v));

const RAIL = 52;
/** A verse counts as shown once most of it is on screen. */
const VIEWABILITY = { itemVisiblePercentThreshold: 60 };

type Glyph = { page: number; code: string; end: boolean; position: number };

/**
 * Verse by verse: one ayah at a time, large, with its meaning beneath. Swipe to the next ayah
 * (right to left, like turning a mushaf page). While the recitation plays, the words already
 * recited light up and the screen moves on with it. Play, Save, Tafsir and Share sit beside it.
 */
export function VersesScreen() {
  useKeepAwake();
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t, lang, tag } = useT();
  const params = useLocalSearchParams<{ key?: string }>();

  // Every verse key in order: the pager runs through the whole Quran.
  const keys = useMemo(() => db.getAllSync<{ key: string }>('SELECT key FROM verses ORDER BY surah, ayah').map((r) => r.key), [db]);
  const [index, setIndex] = useState(() => {
    const want = params.key ?? lastVerse.get();
    return Math.max(0, keys.indexOf(want));
  });
  const key = keys[index] ?? '1:1';
  const [surahNo, ayah] = key.split(':').map(Number);
  const surah = getSurah(db, surahNo);
  const surahName = lang === 'ar' || lang === 'ur' ? surah.nameArabic : surah.name;

  useEffect(() => lastVerse.set(key), [key]);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const list = useRef<FlatList<string>>(null);
  // Moves the pager; the shown verse (index) follows from what comes into view.
  const goTo = useCallback(
    (i: number, animated = true) => list.current?.scrollToIndex({ index: Math.min(Math.max(i, 0), keys.length - 1), animated }),
    [keys.length],
  );
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ViewToken<string>[] }) => {
    const i = viewableItems[0]?.index;
    if (typeof i === 'number') setIndex(i);
  }, []);

  // Follow the recitation: when it moves on to the next verse, so does the screen.
  const playingKey = playerState.useSelect((s) => (s.status === 'playing' ? s.verseKey : null));
  useEffect(() => {
    const i = playingKey ? keys.indexOf(playingKey) : -1;
    if (i >= 0) goTo(i);
  }, [playingKey, keys, goTo]);

  const status = playerState.useSelect((s) => (s.verseKey === key ? s.status : null));
  const playing = status === 'playing';
  const play = () => (status === 'playing' || status === 'paused' ? togglePlay() : playVerse(key));

  const page = useMemo(() => db.getFirstSync<{ page: number }>('SELECT page FROM verses WHERE key = ?', key)?.page ?? 1, [db, key]);
  const saved = bookmarks.useValue().includes(page);

  const [options, setOptions] = useState(false);
  const [sheetKey, setSheetKey] = useState<string | null>(null);

  const renderItem = useCallback<ListRenderItem<string>>(({ item }) => <VersePage verseKey={item} width={width} height={height} />, [width, height]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.header}>
        <IconButton icon="back" label={t('common.back')} onPress={goBack} />
        <ThemedText style={styles.title} numberOfLines={1}>
          {surahName}{' '}
          <ThemedText style={[styles.title, styles.titleCount, { color: colors.textSecondary }]}>
            {`${ayah.toLocaleString(tag)} / ${surah.verses.toLocaleString(tag)}`}
          </ThemedText>
        </ThemedText>
        <IconButton icon="type" size={21} label={t('read.options.open')} onPress={() => setOptions(true)} />
      </View>

      <View style={styles.middle}>
        <View
          style={styles.flex}
          onLayout={(e) => setSize({ width: Math.round(e.nativeEvent.layout.width), height: Math.round(e.nativeEvent.layout.height) })}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`${surahName} ${key}`}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => goTo(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1), false)}>
          {width > 0 ? (
            <FlatList
              ref={list}
              style={styles.flex}
              data={keys}
              keyExtractor={(k) => k}
              renderItem={renderItem}
              horizontal
              // Next verse comes in from the left, as the next page of a mushaf does.
              inverted
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={index}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
              windowSize={3}
              initialNumToRender={1}
              maxToRenderPerBatch={2}
              onViewableItemsChanged={onViewable}
              viewabilityConfig={VIEWABILITY}
            />
          ) : null}
        </View>

        <View style={styles.rail} accessibilityRole="toolbar">
          <CircleButton primary size={RAIL} icon={playing ? 'pause' : 'play'} label={t(playing ? 'home.pause' : 'home.listenFrom')} onPress={play} />
          <CircleButton
            size={RAIL}
            icon="bookmark"
            active={saved}
            label={t(saved ? 'home.saved' : 'home.save')}
            onPress={() => toggleBookmark(page)}
          />
          <CircleButton size={RAIL} icon="book" label={t('reader.verse.tafsir')} onPress={() => setSheetKey(key)} />
          <CircleButton
            size={RAIL}
            icon="share"
            label={t('home.share')}
            onPress={() => router.push(`/share?key=${encodeURIComponent(key)}` as Href)}
          />
        </View>
      </View>

      <Progress verseKey={key} />

      <ReadingOptionsSheet visible={options} onClose={() => setOptions(false)} />
      <VerseSheet verseKey={sheetKey} onClose={() => setSheetKey(null)} onPlay={(k) => playVerse(k)} />
    </View>
  );
}

/** One ayah: the mushaf's own glyphs, its meaning and its reference, centred. */
const VersePage = memo(function VersePage({ verseKey, width, height }: { verseKey: string; width: number; height: number }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { lang } = useT();
  const scale = useReadingScale();
  const arabic = scaled(ARABIC_SIZES[arabicSize.useValue()], scale);
  // The meaning sits larger here than in the reader, as the one thing under the ayah.
  const meaning = scaled(TRANSLATION_SIZES[translationSize.useValue()], scale * 1.33);

  const glyphs = useMemo(
    () =>
      db
        .getAllSync<{ page: number; code: string; is_end: number; position: number }>(
          'SELECT page, code, is_end, position FROM words WHERE verse_key = ? ORDER BY seq',
          verseKey,
        )
        .map((r): Glyph => ({ page: r.page, code: r.code, end: r.is_end === 1, position: r.position })),
    [db, verseKey],
  );
  const ready = usePageFonts(glyphs.map((g) => g.page));
  const verse = useVerseDetail(verseKey);
  const rtl = verse.translationName !== 'Pickthall' && !!translationById(translationId.useValue()).rtl;
  const surahName = lang === 'ar' || lang === 'ur' ? verse.surah.nameArabic : verse.surah.name;

  // How far the recitation has got in this verse; words after it are dimmed.
  const recited = recitedWord.useSelect((w) => (w && w.key === verseKey ? w.position : null));
  const shade = (g: Glyph) => (recited === null || (!g.end && g.position <= recited) ? colors.pageText : colors.verseMarker);

  return (
    <ScrollView style={{ width, height }} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
      <View style={styles.column}>
        {ready && glyphs.length ? (
          <View accessible accessibilityLabel={verse.text} style={[styles.glyphs, { columnGap: arabic.fontSize * 0.22 }]}>
            {glyphs.map((g, i) => (
              <ThemedText
                key={i}
                style={{ fontFamily: pageFontFamily(g.page), fontSize: arabic.fontSize, lineHeight: arabic.lineHeight, color: shade(g) }}>
                {g.code}
              </ThemedText>
            ))}
          </View>
        ) : (
          <ThemedText style={[styles.plain, { fontSize: arabic.fontSize * 0.9, lineHeight: arabic.lineHeight, color: colors.pageText }]}>
            {verse.text}
          </ThemedText>
        )}
        {verse.translation ? (
          <ThemedText
            style={[
              styles.meaning,
              { fontSize: meaning.fontSize, lineHeight: meaning.lineHeight },
              rtl ? styles.rtl : styles.ltr,
            ]}>
            {verse.translation}
          </ThemedText>
        ) : null}
        <Txt kind="caption" muted style={styles.ref}>
          {`${surahName} ${verseKey}`}
        </Txt>
      </View>
    </ScrollView>
  );
});

const clock = (s: number) => {
  const total = Math.max(0, Math.round(s));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** The reciter, and how far into this ayah the recitation is (when it's playing this surah). */
function Progress({ verseKey }: { verseKey: string }) {
  const colors = useTheme();
  const reciterId = preferredReciterId.useValue();
  const active = playerState.useSelect((s) => s.verseKey === verseKey && s.status !== 'idle');
  const reciter = playerState.useSelect((s) => (active ? s.reciter?.name : null)) ?? (findReciter(reciterId) ?? DEFAULT_RECITER).name;
  const position = playerState.useSelect((s) => (active ? s.position : 0));
  const span = active ? verseSpan(verseKey) : null;
  const length = span ? span.to - span.from : 0;
  const done = span ? Math.min(Math.max(position - span.from, 0), length) : 0;

  return (
    <View style={styles.progress}>
      <Txt kind="caption" muted numberOfLines={1} style={styles.reciter}>
        {reciter}
      </Txt>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View style={[styles.fill, { backgroundColor: colors.text, width: length ? `${(done / length) * 100}%` : 0 }]} />
      </View>
      {span ? (
        <Txt kind="caption" muted style={styles.time}>
          {`${clock(done)} / ${clock(length)}`}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  header: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  title: { flexShrink: 1, fontFamily: Manrope.semibold, fontSize: 15, lineHeight: 20, letterSpacing: -0.15, textAlign: 'center' },
  titleCount: { fontFamily: Manrope.regular },
  middle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingStart: 12, paddingEnd: 16 },
  page: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 24 },
  column: { width: '100%', maxWidth: MaxColumnWidth, alignItems: 'center' },
  // Glyphs are laid out in reading order, right to left, whatever the app's direction.
  glyphs: { direction: 'ltr', flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'center' },
  plain: { writingDirection: 'rtl', textAlign: 'center' },
  meaning: { marginTop: 20, fontFamily: Manrope.medium, letterSpacing: -0.2 },
  ltr: { writingDirection: 'ltr', textAlign: 'center' },
  rtl: { writingDirection: 'rtl', textAlign: 'center' },
  ref: { marginTop: 14, textAlign: 'center' },
  rail: { gap: 14 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 24, minHeight: 24 },
  reciter: { maxWidth: '45%' },
  track: { flex: 1, height: 2, borderRadius: 1, overflow: 'hidden' },
  fill: { height: 2 },
  time: { fontVariant: ['tabular-nums'] },
});
