import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { NavigationBar } from 'expo-navigation-bar';
import { useSQLiteContext } from 'expo-sqlite';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import PagerView from 'react-native-pager-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Loader } from '@/components/loader';
import { followRecitation, playerState, playVerse, togglePlay } from '@/audio/player';
import { DEFAULT_RECITER, findReciter, preferredReciterId } from '@/audio/reciters';
import { Icon } from '@/components/icon';
import { CircleButton, IconButton, Segmented, Txt, Type } from '@/components/ui';
import { LtrRegion, ThemedText } from '@/components/themed-text';
import { Manrope, MaxColumnWidth, MaxContentWidth, Radius, ReaderControlsTimeoutMs, Spacing } from '@/constants/theme';
import {
  getBasmalaCodes,
  getPage,
  getPageFirstVerse,
  getPageSummary,
  getVersePage,
  TOTAL_PAGES,
} from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Key } from '@/i18n';
import { IndexSheet } from '@/screens/reader/index-sheet';
import { KhatmCelebration } from '@/screens/reader/khatm-celebration';
import { ReadingOptionsSheet } from '@/screens/reader/reading-options';
import { WordCard } from '@/screens/reader/word-card';
import { HEADER_DETAIL_FONT, HEADER_DETAIL_SOURCE, MushafPage } from '@/screens/reader/mushaf-page';
import { TranslationBlock } from '@/screens/reader/translation-block';
import { VerseSheet } from '@/screens/reader/verse-sheet';
import { loadPageFont, prefetchPageFonts, readyPage, usePageFont, useRegisteredFont } from '@/utils/page-fonts';
import {
  bookmarks,
  readingMode,
  toggleBookmark,
  translationLayout,
  translationSize,
  verseTipSeen,
  type ReadingMode,
  type TranslationLayout,
} from '@/utils/reader-prefs';
import { pageVerseKeys } from '@/data/translations';
import { useTranslation } from '@/hooks/use-translation';
import { VerseList } from '@/screens/reader/verse-list';
import { setLastReadPage } from '@/utils/reading-progress';
import { recordPageRead } from '@/utils/reading-stats';
import { goBack } from '@/utils/navigation';

const MODES: readonly { value: ReadingMode; key: Key }[] = [
  { value: 'mushaf', key: 'read.mode.mushaf' },
  { value: 'page', key: 'read.mode.page' },
  { value: 'verses', key: 'read.mode.verses' },
];

/** m:ss for the recitation clock. */
const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** How long a page must stay open to count towards reading stats. */
const PAGE_READ_MS = 8000;

/** How many pages either side of the current one are kept rendered. */
const RENDER_RADIUS = 2;

/** How many pages either side get their fonts fetched ahead of time. */
const PREFETCH_RADIUS = 5;

const PAGE_NUMBERS = Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1);

/**
 * Full-screen, chrome-free Quran reader. Pages turn right-to-left like a printed mushaf;
 * a single tap reveals light controls that auto-hide.
 */
export function Reader({ page: initialPage, verse }: { page: number; verse?: string }) {
  useKeepAwake();
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const tipInset = Math.max(Spacing.four, (useWindowDimensions().width - MaxColumnWidth) / 2);
  const pager = useRef<PagerView>(null);
  const [current, setCurrent] = useState(initialPage);
  const [controlsVisible, setControlsVisible] = useState(false);
  const [indexOpen, setIndexOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const mode = readingMode.useValue();
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saved = bookmarks.useValue();
  const isBookmarked = saved.includes(current);

  // A verse chosen elsewhere (search) or long-pressed here is tinted on the page.
  const [highlight, setHighlight] = useState<string | null>(verse ?? null);
  const [sheetVerse, setSheetVerse] = useState<string | null>(null);

  // Opening the reader again with another page (index, search, deep link) turns to that page.
  const request = `${initialPage}|${verse ?? ''}`;
  const [requested, setRequested] = useState(request);
  if (requested !== request) {
    setRequested(request);
    setCurrent(initialPage);
    setHighlight(verse ?? null);
  }
  useEffect(() => {
    pager.current?.setPageWithoutAnimation(Number(requested.split('|')[0]) - 1);
  }, [requested]);

  const tipSeen = verseTipSeen.useValue();
  useEffect(() => {
    if (tipSeen) return;
    const timer = setTimeout(() => verseTipSeen.set(true), 15000);
    return () => clearTimeout(timer);
  }, [tipSeen]);

  const openVerse = useCallback((key: string) => {
    verseTipSeen.set(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setHighlight(key);
    setSheetVerse(key);
  }, []);

  const closeVerse = useCallback(() => {
    setSheetVerse(null);
    setHighlight(null);
  }, []);

  // Recitation: tint the verse being recited and turn pages to follow it.
  const audioStatus = playerState.useSelect((s) => s.status);
  const audioSurah = playerState.useSelect((s) => s.surah);
  const recitedVerse = playerState.useSelect((s) => (s.timed && s.surah ? s.verseKey : null));
  const follow = followRecitation.useValue();
  const [followed, setFollowed] = useState<string | null>(null);
  const [followTurn, setFollowTurn] = useState<{ page: number } | null>(null);
  if (recitedVerse !== followed) {
    setFollowed(recitedVerse);
    if (recitedVerse && follow && audioStatus === 'playing') {
      const versePage = getVersePage(db, recitedVerse);
      if (versePage !== current) {
        setCurrent(versePage);
        setFollowTurn({ page: versePage });
      }
    }
  }
  useEffect(() => {
    if (followTurn) pager.current?.setPage(followTurn.page - 1);
  }, [followTurn]);
  const shownHighlight = highlight ?? (follow ? recitedVerse : null);

  const goToPage = useCallback((page: number) => {
    prefetchPageFonts(page, 1);
    readyPage(page).then(() => {
      pager.current?.setPageWithoutAnimation(page - 1);
      setCurrent(page);
    });
  }, []);

  // Header details and the basmala (drawn with page 1's font) are shared by every page.
  const detailFontLoaded = useRegisteredFont(HEADER_DETAIL_FONT, HEADER_DETAIL_SOURCE);
  const [basmalaFontReady, setBasmalaFontReady] = useState(false);
  useEffect(() => {
    loadPageFont(1).then(() => setBasmalaFontReady(true), () => setBasmalaFontReady(true));
  }, []);
  const basmala = useMemo(() => getBasmalaCodes(db), [db]);
  const summary = useMemo(() => getPageSummary(db, current), [db, current]);
  // The play button controls the recitation only when it's of the surah on this page.
  const audioHere = audioSurah === summary.surah.number && audioStatus !== 'error';
  const playingHere = audioHere && audioStatus === 'playing';
  // The bottom bar: who recites, how far the recitation of this surah is, and which verse.
  const preferredReciter = preferredReciterId.useValue();
  const playingReciter = playerState.useSelect((s) => s.reciter);
  const reciterName = (audioHere ? playingReciter : null)?.name ?? findReciter(preferredReciter)?.name ?? DEFAULT_RECITER.name;
  const audioPosition = playerState.useSelect((s) => s.position);
  const audioDuration = playerState.useSelect((s) => s.duration);
  const audioVerse = playerState.useSelect((s) => s.verseKey);
  const progress = audioHere && audioDuration > 0 ? Math.min(audioPosition / audioDuration, 1) : current / TOTAL_PAGES;
  const position =
    audioHere && audioVerse
      ? t('read.verseOf', { n: Number(audioVerse.split(':')[1]), total: summary.surah.verses })
      : audioHere && audioDuration > 0
        ? `${clock(audioPosition)} / ${clock(audioDuration)}`
        : t('read.page', { n: current });

  useEffect(() => {
    setLastReadPage(current);
    prefetchPageFonts(current, PREFETCH_RADIUS);
    // A page counts as read once it has been open for a little while.
    const timer = setTimeout(() => recordPageRead(current), PAGE_READ_MS);
    return () => clearTimeout(timer);
  }, [current]);

  // Tapping a word shows the controls with that word's meaning above them.
  const [word, setWord] = useState<{ key: string; position: number; page: number } | null>(null);

  const clearTimer = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
  }, []);

  const scheduleHide = useCallback(
    (ms: number = ReaderControlsTimeoutMs) => {
      clearTimer();
      hideTimer.current = setTimeout(() => {
        setControlsVisible(false);
        setWord(null);
      }, ms);
    },
    [clearTimer, setWord],
  );

  const toggleControls = useCallback(() => {
    setHighlight(null);
    setWord(null);
    setControlsVisible((visible) => {
      if (!visible) scheduleHide();
      else clearTimer();
      return !visible;
    });
  }, [scheduleHide, clearTimer]);

  const showWord = useCallback(
    (key: string, position: number, page: number) => {
      setHighlight(null);
      setWord({ key, position, page });
      setControlsVisible(true);
      // Long enough to read the meaning.
      scheduleHide(ReaderControlsTimeoutMs * 2);
    },
    [scheduleHide, setWord],
  );

  useEffect(() => clearTimer, [clearTimer]);

  const sharedReady = detailFontLoaded && basmalaFontReady;

  return (
    <View style={[styles.root, { backgroundColor: colors.page }]}>
      <NavigationBar hidden />

      {sharedReady ? (
        <PagerView
          ref={pager}
          // The pages keep their mushaf order and swipe direction whatever the app's language.
          style={[styles.flex, styles.ltr]}
          layoutDirection="rtl"
          initialPage={initialPage - 1}
          offscreenPageLimit={1}
          onPageSelected={(e) => setCurrent(e.nativeEvent.position + 1)}>
          {PAGE_NUMBERS.map((p) => (
            <View key={p} style={styles.flex} collapsable={false}>
              {Math.abs(p - current) <= RENDER_RADIUS ? (
                <ReaderPage
                  page={p}
                  basmala={basmala}
                  highlight={shownHighlight}
                  onVerseLongPress={openVerse}
                  topInset={insets.top}
                  bottomInset={insets.bottom}
                  onTap={toggleControls}
                  followWord={follow && !highlight}
                  onWordPress={showWord}
                  selectedWord={word ? `${word.key}#${word.position}` : null}
                />
              ) : null}
            </View>
          ))}
        </PagerView>
      ) : (
        <View style={styles.center}>
          <Loader color={colors.text} />
        </View>
      )}

      {controlsVisible ? (
        <>
          <View style={[styles.topBar, { paddingTop: insets.top + 4, backgroundColor: colors.page }]}>
            <View style={styles.headerRow}>
              <IconButton icon="back" label={t('reader.controls.back')} onPress={() => goBack()} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('read.options.index')}
                onPress={() => {
                  clearTimer();
                  setIndexOpen(true);
                }}
                style={({ pressed }) => [styles.title, pressed && { opacity: 0.6 }]}>
                <ThemedText numberOfLines={1} style={Type.label}>
                  {summary.surah.name}{' '}
                  <ThemedText style={[Type.label, { fontFamily: Manrope.regular, color: colors.textSecondary }]}>
                    {t('reader.juz', { n: summary.juz })}
                  </ThemedText>
                </ThemedText>
              </Pressable>
              <View style={styles.row}>
                <IconButton
                  icon="bookmark"
                  filled={isBookmarked}
                  label={isBookmarked ? t('reader.controls.removeBookmark') : t('reader.controls.bookmark')}
                  onPress={() => {
                    toggleBookmark(current);
                    scheduleHide();
                  }}
                />
                <IconButton
                  icon="sliders"
                  label={t('read.options.open')}
                  onPress={() => {
                    clearTimer();
                    setOptionsOpen(true);
                  }}
                />
              </View>
            </View>
            {mode === 'verses' ? (
              <View style={styles.modes}>
                <Segmented
                  options={MODES.map((m) => ({ value: m.value, label: t(m.key) }))}
                  value={mode}
                  onChange={(m) => {
                    readingMode.set(m);
                    scheduleHide();
                  }}
                  height={32}
                />
              </View>
            ) : null}
          </View>

          <View style={[styles.bottomArea, { paddingBottom: insets.bottom + 12, backgroundColor: colors.page }]}>
            {word ? <WordCard word={word} onClose={() => setWord(null)} /> : null}
            <View style={styles.audioRow}>
              <CircleButton
                icon={playingHere ? 'pause' : 'play'}
                primary
                size={40}
                label={playingHere ? t('reader.controls.pause') : t('reader.controls.play')}
                onPress={() => {
                  scheduleHide();
                  if (audioHere) togglePlay();
                  else playVerse(getPageFirstVerse(db, current));
                }}
              />
              <Txt kind="caption" muted numberOfLines={1} style={styles.reciter}>
                {reciterName}
              </Txt>
              <View style={[styles.track, { backgroundColor: colors.border }]}>
                <View style={[styles.trackFill, { backgroundColor: colors.text, width: `${Math.round(progress * 100)}%` }]} />
              </View>
              <Txt kind="caption" muted>
                {position}
              </Txt>
            </View>
          </View>
        </>
      ) : null}

      {!tipSeen && sharedReady ? (
        <Pressable
          onPress={() => verseTipSeen.set(true)}
          accessibilityRole="button"
          accessibilityLabel={t('reader.tip.label')}
          style={[
            styles.tip,
            // On iPad the tip sits in a centred column instead of running edge to edge.
            { left: tipInset, right: tipInset, bottom: insets.bottom + 32, backgroundColor: colors.surface, borderColor: colors.border },
          ]}>
          <Txt kind="small" style={styles.tipText}>
            {t('reader.tip.text')}
          </Txt>
          <Icon name="close" size={16} color={colors.textSecondary} />
        </Pressable>
      ) : null}

      <ReadingOptionsSheet
        visible={optionsOpen}
        onClose={() => {
          setOptionsOpen(false);
          scheduleHide();
        }}
      />

      <VerseSheet
        verseKey={sheetVerse}
        onClose={closeVerse}
        onPlay={(key) => {
          closeVerse();
          playVerse(key);
        }}
      />

      <IndexSheet
        visible={indexOpen}
        currentPage={current}
        onClose={() => setIndexOpen(false)}
        onSelectPage={goToPage}
      />

      <KhatmCelebration onStartAgain={() => goToPage(1)} />
    </View>
  );
}

/**
 * One page of the pager, in the reader's chosen style: the printed page alone (fitted to
 * the screen), the page with its translation below or beside it, or verse by verse.
 */
export const ReaderPage = memo(function ReaderPage({
  page,
  basmala,
  highlight,
  onVerseLongPress,
  topInset,
  bottomInset,
  onTap,
  mode: modeOverride,
  layout: layoutOverride,
  followWord,
  onWordPress,
  selectedWord,
}: {
  page: number;
  basmala: string;
  highlight: string | null;
  onVerseLongPress: (verseKey: string) => void;
  topInset: number;
  bottomInset: number;
  onTap: () => void;
  /** Show this style instead of the saved one (for previews). */
  mode?: ReadingMode;
  layout?: TranslationLayout;
  /** Light up the recited word (when following the recitation). */
  followWord?: boolean;
  /** A tap on a word, to show its meaning. */
  onWordPress?: (verseKey: string, position: number, page: number) => void;
  /** The word whose meaning is showing, as `verse#position`. */
  selectedWord?: string | null;
}) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const font = usePageFont(page);
  const data = useMemo(() => getPage(db, page), [db, page]);
  // Verse by verse: keep the verse being recited in view as the recitation moves on.
  const versesScroll = useRef<ScrollView>(null);
  const versesTop = useRef(0);
  const scrollToVerse = useCallback((y: number) => {
    versesScroll.current?.scrollTo({ y: Math.max(versesTop.current + y - Spacing.five, 0), animated: true });
  }, []);
  const savedMode = readingMode.useValue();
  const savedLayout = translationLayout.useValue();
  const mode = modeOverride ?? savedMode;
  const layout = layoutOverride ?? savedLayout;
  const size = translationSize.useValue();
  const keys = useMemo(() => pageVerseKeys(db, page), [db, page]);
  const translation = useTranslation(mode === 'page' ? keys : []);
  const [bodyHeight, setBodyHeight] = useState(0);
  const side = mode === 'page' && layout === 'side';
  // On phones the printed page needs most of the width beside a translation.
  const { width: screenWidth } = useWindowDimensions();
  const narrow = screenWidth < 600;

  const mushaf =
    font.state === 'ready' ? (
      bodyHeight ? (
        <MushafPage
          data={data}
          basmala={basmala}
          highlight={highlight}
          onVerseLongPress={onVerseLongPress}
          onPress={onTap}
          onWordPress={onWordPress}
          selectedWord={selectedWord}
          followWord={followWord}
          fitHeight={mode === 'mushaf' || side ? bodyHeight - Spacing.three * 2 : undefined}
        />
      ) : null
    ) : font.state === 'loading' ? (
      <View style={styles.pagePlaceholder}>
        <DelayedSpinner />
      </View>
    ) : (
      <Pressable onPress={font.retry} style={styles.pagePlaceholder} accessibilityRole="button">
        <ThemedText themeColor="textSecondary" style={styles.centerText}>
          {t('reader.pageOffline')}
        </ThemedText>
      </Pressable>
    );

  const meaning =
    translation.status === 'ready' ? (
      <TranslationBlock verses={translation.verses} size={size} rtl={translation.rtl} />
    ) : (
      <Pressable onPress={translation.status === 'error' ? translation.retry : undefined}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
          {translation.status === 'error'
            ? t('reader.translationFailed', { name: translation.name })
            : t('reader.translationDownloading', { name: translation.name })}
        </ThemedText>
      </Pressable>
    );

  return (
    // The printed page is laid out the same in every language (Arabic on the right).
    <LtrRegion.Provider value>
    <View style={[styles.flex, styles.ltr, { paddingTop: topInset + Spacing.three, paddingBottom: bottomInset }]}>
      <View style={[styles.runningHeads, styles.pageStack]}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('reader.runningHead', { n: data.currentSurah.number, name: data.currentSurah.name })}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('reader.juz', { n: data.juz })}
        </ThemedText>
      </View>

      <View style={styles.flex} onLayout={(e) => setBodyHeight(e.nativeEvent.layout.height)}>
        {mode === 'verses' ? (
          <ScrollView ref={versesScroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.pageStack} onLayout={(e) => (versesTop.current = e.nativeEvent.layout.y)}>
              <VerseList
                page={page}
                basmala={basmala}
                highlight={highlight}
                onVerseLongPress={onVerseLongPress}
                onTap={onTap}
                followWord={followWord}
                onFollowVerse={scrollToVerse}
                onWordPress={onWordPress}
                selectedWord={selectedWord}
              />
            </View>
          </ScrollView>
        ) : side ? (
          // Arabic on the right, its meaning on the left.
          <View style={styles.sideBySide}>
            <ScrollView style={{ width: narrow ? '38%' : '42%', flexGrow: 0 }} contentContainerStyle={styles.sideContent} showsVerticalScrollIndicator={false}>
              <Pressable onPress={onTap} accessibilityLabel={t('reader.translation')}>
                {meaning}
              </Pressable>
            </ScrollView>
            <View style={[styles.sideRule, { backgroundColor: colors.hairline }]} />
            <Pressable onPress={onTap} style={styles.sideMushaf} accessibilityLabel={t('reader.pageLabel', { n: page })}>
              {mushaf}
            </Pressable>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={[styles.content, mode === 'mushaf' && styles.contentCentered]}
            alwaysBounceVertical={false}
            showsVerticalScrollIndicator={false}>
            <Pressable
              onPress={onTap}
              accessibilityLabel={t('reader.pageLabelTap', { n: page })}
              style={styles.pageStack}>
              {mushaf}
            </Pressable>
            {mode === 'page' ? (
              <Pressable onPress={onTap} accessibilityLabel={t('reader.translation')} style={styles.pageStack}>
                <View style={[styles.divider, { backgroundColor: colors.hairline }]} />
                {meaning}
              </Pressable>
            ) : null}
          </ScrollView>
        )}
      </View>

      <ThemedText type="small" themeColor="textSecondary" style={styles.pageNumberInline}>
        {page}
      </ThemedText>
    </View>
    </LtrRegion.Provider>
  );
});

/** A spinner that only appears if loading takes noticeably long, so quick loads don't flash. */
function DelayedSpinner() {
  const colors = useTheme();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), 350);
    return () => clearTimeout(t);
  }, []);
  return show ? <Loader color={colors.text} /> : null;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  ltr: {
    direction: 'ltr',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.four,
  },
  sideBySide: {
    flex: 1,
    flexDirection: 'row',
    paddingHorizontal: Spacing.two,
  },
  sideContent: {
    paddingVertical: Spacing.three,
    paddingRight: Spacing.two,
  },
  sideRule: {
    width: StyleSheet.hairlineWidth,
    marginVertical: Spacing.three,
  },
  sideMushaf: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: Spacing.three,
    paddingLeft: Spacing.two,
  },
  contentCentered: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginBottom: Spacing.two,
  },
  pageNumberInline: {
    textAlign: 'center',
    paddingVertical: Spacing.one,
  },
  pageStack: {
    width: '100%',
    // Wide enough to use an iPad's screen, still a readable column; phones are narrower than this.
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.two,
  },
  runningHeads: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three + Spacing.one,
  },
  pagePlaceholder: {
    minHeight: 200,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  centerText: {
    textAlign: 'center',
  },
  // A solid band over the running heads, so the controls never sit on top of text.
  // A solid band over the running heads, so the controls never sit on top of text.
  topBar: {
    position: 'absolute',
    zIndex: 10,
    elevation: 10,
    top: 0,
    left: 0,
    right: 0,
    paddingBottom: 8,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', height: 44, paddingHorizontal: 10 },
  title: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 44 },
  row: { flexDirection: 'row' },
  modes: { paddingHorizontal: 20, paddingTop: 12 },
  tip: {
    position: 'absolute',
    left: Spacing.four,
    right: Spacing.four,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: Radius.card,
    borderWidth: 1,
  },
  tipText: {
    flex: 1,
  },
  bottomArea: {
    position: 'absolute',
    gap: 12,
    paddingTop: 10,
    zIndex: 10,
    elevation: 10,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  audioRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, maxWidth: MaxContentWidth, width: '100%', alignContent: 'center' },
  reciter: { maxWidth: '40%' },
  track: { flex: 1, height: 2, borderRadius: 1, overflow: 'hidden' },
  trackFill: { height: 2 },
});
