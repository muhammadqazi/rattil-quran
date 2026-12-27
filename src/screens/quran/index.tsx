import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { appAlert } from '@/components/app-dialog';
import { Loader } from '@/components/loader';
import { MushafDownloadProgress } from '@/components/mushaf-download';
import { ReaderPreview } from '@/components/reader-preview';
import { Icon } from '@/components/icon';
import { TabFrame, useTabScroll } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { NumberCircle, ProgressRing } from '@/components/tool-layout';
import { IconButton, Type } from '@/components/ui';
import { MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { getJuzStarts, getPageSummary, getSurahs, TOTAL_PAGES } from '@/data/quran-db';
import { translationById } from '@/data/translations';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { t as translateNow, useT, type Key } from '@/i18n';
import { place, type Place } from '@/tools/location';
import { formatClock, nextPrayer, PRAYER_LABELS, prayerSettings, prayerTimesFor, type PrayerSettings } from '@/tools/prayer';
import { ReadingModeCards } from '@/screens/reading-settings';
import { HEADER_DETAIL_FONT, HEADER_DETAIL_SOURCE } from '@/screens/reader/mushaf-page';
import { toArabicDigits } from '@/utils/arabic-digits';
import {
  bookmarks,
  readingMode,
  readingStyleChosen,
  translationId,
  translationLayout,
} from '@/utils/reader-prefs';
import { readyPage, useRegisteredFont } from '@/utils/page-fonts';
import { seasonOf, seasonPreview } from '@/utils/season';
import { ramadanCalendar } from '@/tools/ramadan';
import { createStore } from '@/utils/store';
import { getLastReadPage, subscribeLastRead } from '@/utils/reading-progress';
import { dailyGoal, GOAL_OPTIONS, readingLog, readingStats } from '@/utils/reading-stats';

type ListTab = 'surahs' | 'juz' | 'bookmarks';

/** What's being opened right now (a row key or 'resume'), so it can show a spinner meanwhile. */
const opening = createStore<string | null>(null);

const openReader = (page: number, key: string) => {
  if (opening.get()) return;
  opening.set(key);
  readyPage(page, 2500)
    .then(() => router.push({ pathname: '/reader', params: { page: String(page) } }))
    // Clear after the reader has slid in, so the spinner doesn't vanish before the page shows.
    .finally(() => setTimeout(() => opening.set(null), 400));
};

/** Quran tab: pick up where you left off, see how you read, then browse surahs, juz and bookmarks. */
export function QuranHome() {
  const { scrollY, onScroll, contentTop } = useTabScroll();
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t, lang } = useT();
  const arabicScript = lang === 'ar' || lang === 'ur';
  const [tab, setTab] = useState<ListTab>('surahs');
  const openingKey = opening.useValue();
  const surahs = useMemo(() => getSurahs(db), [db]);
  const juzs = useMemo(() => getJuzStarts(db), [db]);
  const saved = bookmarks.useValue();

  type Row = { key: string; title: string; subtitle: string; arabic?: string; badge: string; page: number; icon?: boolean };
  const rows: Row[] = useMemo(() => {
    if (tab === 'surahs') {
      return surahs.map((s) => ({
        key: `s${s.number}`,
        // Arabic and Urdu readers know the surahs by their Arabic names.
        title: arabicScript ? s.nameArabic : s.name,
        // Surah meanings exist in English only, so other languages show verses and place.
        subtitle:
          lang === 'en'
            ? t('reader.home.surahSubtitle', { meaning: s.meaning, verses: s.verses, place: t(s.revelation === 'makkah' ? 'reader.meccan' : 'reader.medinan') })
            : t('reader.home.surahSubtitleShort', { verses: s.verses, place: t(s.revelation === 'makkah' ? 'reader.meccan' : 'reader.medinan') }),
        arabic: arabicScript ? undefined : s.nameArabic,
        badge: String(s.number),
        page: s.pageStart,
      }));
    }
    if (tab === 'juz') {
      return juzs.map((j) => ({
        key: `j${j.juz}`,
        title: t('reader.juz', { n: j.juz }),
        subtitle: t('reader.home.juzSubtitle', { surah: j.surahName, verse: j.verseKey, page: j.page }),
        arabic: `الجزء ${toArabicDigits(j.juz)}`,
        badge: String(j.juz),
        page: j.page,
      }));
    }
    return saved.map((p) => {
      const s = getPageSummary(db, p);
      return {
        key: `b${p}`,
        title: t('reader.page', { n: p }),
        subtitle: t('reader.index.pageSubtitle', { surah: s.surah.name, juz: s.juz }),
        badge: '',
        page: p,
        icon: true,
      };
    });
  }, [tab, surahs, juzs, saved, db, t, lang, arabicScript]);

  return (
    <TabFrame
      title={t('reader.home.title')}
      leading={router.canGoBack() ? 'back' : 'menu'}
      scrollY={scrollY}
      accessory={<IconButton icon="search" size={21} label={t('reader.home.search')} onPress={() => router.push('/search')} />}>
      <Animated.FlatList
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        data={rows}
        keyExtractor={(r) => r.key}
        contentContainerStyle={[styles.content, { paddingTop: contentTop + Spacing.one }]}
        ListHeaderComponent={<Header tab={tab} onTab={setTab} />}
        ListEmptyComponent={
          tab === 'bookmarks' ? (
            <View style={styles.empty}>
              <Icon name="bookmark" size={26} color={colors.textSecondary} />
              <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
                {t('reader.home.noBookmarks')}
              </ThemedText>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <Pressable
            onPressIn={() => readyPage(item.page, 0)}
            onPress={() => openReader(item.page, item.key)}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${item.subtitle}`}
            style={({ pressed }) => [styles.row, { borderBottomColor: colors.divider }, pressed && { opacity: 0.6 }]}>
            {item.icon ? (
              <View style={styles.badge}>
                <Icon name="bookmark" size={16} color={colors.textSecondary} filled />
              </View>
            ) : (
              <NumberCircle n={item.badge} />
            )}
            <View style={styles.rowText}>
              <ThemedText numberOfLines={1} style={styles.rowTitle}>
                {item.title}
              </ThemedText>
              {item.icon ? (
                <ThemedText themeColor="textSecondary" numberOfLines={1} style={Type.caption}>
                  {item.subtitle}
                </ThemedText>
              ) : null}
            </View>
            {openingKey === item.key ? (
              <Loader color={colors.text} style={styles.rowSpinner} />
            ) : item.arabic ? (
              <ThemedText style={[styles.rowArabic, { color: colors.textSecondary }]}>{item.arabic}</ThemedText>
            ) : null}
          </Pressable>
        )}
      />
    </TabFrame>
  );
}

/** Surahs / Juz / Bookmarks as plain text tabs (design canvas), with the mushaf download status above. */
function Header({ tab, onTab }: { tab: ListTab; onTab: (t: ListTab) => void }) {
  const colors = useTheme();
  const { t } = useT();
  return (
    <View style={styles.header}>
      <MushafDownloadProgress />
      <View accessibilityRole="tablist" style={styles.segments}>
        {(
          [
            ['surahs', 'reader.tab.surahs'],
            ['juz', 'reader.tab.juz'],
            ['bookmarks', 'reader.tab.bookmarks'],
          ] as [ListTab, Key][]
        ).map(([key, label]) => {
          const on = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => onTab(key)}
              hitSlop={10}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}>
              <ThemedText style={[styles.segmentLabel, { color: on ? colors.text : colors.textTertiary }]}>{t(label)}</ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Where you left off, with the surah name in calligraphy and progress through the Quran. */
export function ContinueCard() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t, lang } = useT();
  const fontLoaded = useRegisteredFont(HEADER_DETAIL_FONT, HEADER_DETAIL_SOURCE);
  const lastPage = useSyncExternalStore(subscribeLastRead, getLastReadPage);
  const resuming = opening.useValue() === 'resume';
  const last = useMemo(() => getPageSummary(db, lastPage), [db, lastPage]);
  const progress = lastPage / TOTAL_PAGES;

  return (
    <Pressable
      onPress={() => openReader(lastPage, 'resume')}
      accessibilityRole="button"
      accessibilityLabel={t('reader.home.continueLabel', { surah: last.surah.name, page: lastPage })}
      style={({ pressed }) => [
        styles.hero,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && { opacity: 0.85 },
      ]}>
      <View style={styles.heroTop}>
        <View style={[styles.flex, styles.heroText]}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('reader.home.continue')}
          </ThemedText>
          {lang === 'ar' || lang === 'ur' ? null : (
            <ThemedText type="heading" numberOfLines={1}>
              {last.surah.name}
            </ThemedText>
          )}
          <ThemedText
            style={[
              styles.heroArabic,
              { color: colors.text, fontFamily: fontLoaded ? HEADER_DETAIL_FONT : undefined },
            ]}>
            {last.surah.nameArabic}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('reader.home.pageJuz', { page: lastPage, juz: last.juz })}
          </ThemedText>
        </View>
        {/* The page itself, where you left off. */}
        <ReaderPreview page={lastPage} mode="mushaf" width={78} fallback={null} label="" />
      </View>

      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View style={[styles.fill, { width: `${Math.max(progress * 100, 1)}%`, backgroundColor: colors.accent }]} />
      </View>

      <View style={styles.heroBottom}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          {t('reader.home.progress', { percent: Math.round(progress * 100) })}
        </ThemedText>
        <View style={[styles.resume, { backgroundColor: colors.accent }]}>
          {resuming ? (
            <Loader size={22} color={colors.onAccent} />
          ) : (
            <MaterialCommunityIcons name="play" size={16} color={colors.onAccent} />
          )}
          <ThemedText type="smallBold" style={{ color: colors.onAccent }}>
            {t('reader.home.resume')}
          </ThemedText>
        </View>
      </View>
    </Pressable>
  );
}

/** Ramadan: Iftar (Maghrib) while fasting, otherwise when Suhoor ends (the next Fajr). */
function fastTimes(where: Place, now: Date, settings: PrayerSettings) {
  const today = prayerTimesFor(where, now, settings);
  if (now < today.fajr) return { label: translateNow('reader.home.suhoorEnds'), time: today.fajr };
  if (now < today.maghrib) return { label: translateNow('reader.home.iftar'), time: today.maghrib };
  const tomorrow = prayerTimesFor(where, new Date(now.getTime() + 86_400_000), settings);
  return { label: translateNow('reader.home.suhoorEnds'), time: tomorrow.fajr };
}

/** In the weeks before Ramadan, a countdown; in Ramadan, the day and the next of Suhoor or Iftar. */
export function RamadanBanner() {
  const colors = useTheme();
  const { t } = useT();
  const now = useNow(60_000);
  const preview = seasonPreview.useValue();
  const cal = ramadanCalendar(now, preview);
  const s = cal.stage;
  let text: string | null = null;
  if (s.stage === 'before' && s.daysUntil <= 40)
    text = t(s.daysUntil === 1 ? 'reader.home.ramadanIn.one' : 'reader.home.ramadanIn.other', { n: s.daysUntil });
  // (The Today card already shows Iftar or Suhoor; the banner leads to the rest of the day.)
  else if (s.stage === 'during') text = t('reader.home.ramadanDay', { day: s.day });
  else if (s.stage === 'eid') text = t('reader.home.eid');
  if (!text) return null;
  return (
    <Pressable
      onPress={() => router.push('/ramadan')}
      accessibilityRole="button"
      accessibilityLabel={text}
      style={[styles.friday, { borderColor: colors.border }]}>
      <MaterialCommunityIcons name="moon-waning-crescent" size={18} color={colors.text} />
      <ThemedText type="small" style={styles.flex} numberOfLines={1}>
        {text}
      </ThemedText>
      <ThemedText style={[styles.fridayAr, { color: colors.text }]}>رمضان</ThemedText>
    </Pressable>
  );
}

/** On Fridays: a gentle nudge to read Surah Al-Kahf. */
export function FridayKahf() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const now = useNow(60_000);
  const { friday } = seasonOf(now, seasonPreview.useValue());
  const kahf = useMemo(() => getSurahs(db)[17], [db]);
  if (!friday) return null;
  // The surah's name is set in bold inside the sentence.
  const [before, after = ''] = t('reader.home.friday').split('{surah}');
  return (
    <Pressable
      onPressIn={() => readyPage(kahf.pageStart, 0)}
      onPress={() => openReader(kahf.pageStart, 's18')}
      accessibilityRole="button"
      accessibilityLabel={t('reader.home.fridayLabel')}
      style={[styles.friday, { borderColor: colors.border }]}>
      <MaterialCommunityIcons name="star-four-points-outline" size={18} color={colors.text} />
      <ThemedText type="small" style={styles.flex} numberOfLines={1}>
        {before}
        <ThemedText type="smallBold">Al-Kahf</ThemedText>
        {after}
      </ThemedText>
      <ThemedText style={[styles.fridayAr, { color: colors.text }]}>{kahf.nameArabic}</ThemedText>
    </Pressable>
  );
}

/** Lets the reader pick how many pages a day they aim for (or none). */
function chooseGoal() {
  const current = dailyGoal.get();
  appAlert(
    translateNow('reader.goal.title'),
    translateNow('reader.goal.message'),
    [
      ...GOAL_OPTIONS.map((n) => ({
        text: n
          ? `${translateNow(n === 1 ? 'reader.goal.perDay.one' : 'reader.goal.perDay.other', { n })}${n === current ? ' ✓' : ''}`
          : `${translateNow('reader.goal.none')}${current === 0 ? ' ✓' : ''}`,
        onPress: () => dailyGoal.set(n),
      })),
      { text: translateNow('reader.cancel'), style: 'cancel' as const },
    ],
  );
}

/** Today at a glance: the next prayer, pages read (or the daily goal), and the reading streak. */
export function TodayCard() {
  const colors = useTheme();
  const { t } = useT();
  const where = place.useValue();
  const settings = prayerSettings.useValue();
  const now = useNow(60_000);
  const stats = readingStats(readingLog.useValue());
  const next = where ? nextPrayer(where, now, settings) : null;

  const goal = dailyGoal.useValue();
  const { ramadanDay } = seasonOf(now, seasonPreview.useValue());
  const db = useSQLiteContext();
  const juzs = useMemo(() => getJuzStarts(db), [db]);
  // In Ramadan: when the fast ends or begins next, and a juz a day.
  const fast = ramadanDay && where ? fastTimes(where, now, settings) : null;
  const juz = ramadanDay ? juzs[ramadanDay - 1] : null;
  const cells: { label: string; value: string; ring?: number; onPress?: () => void }[] = [
    fast
      ? { label: fast.label, value: formatClock(fast.time), onPress: () => router.push('/ramadan') }
      : next
        ? { label: PRAYER_LABELS[next.name].en, value: formatClock(next.time), onPress: () => router.push('/prayer') }
        : { label: t('reader.home.prayerTimes'), value: t('reader.home.setPlace'), onPress: () => router.push('/location') },
    ...(juz
      ? [
          {
            label: t('reader.home.ramadan', { day: ramadanDay ?? '' }),
            value: t('reader.juz', { n: juz.juz }),
            onPress: () => openReader(juz.page, `j${juz.juz}`),
          },
        ]
      : []),
    goal
      ? {
          label: t('reader.home.dailyGoal'),
          value: t('reader.home.goalProgress', { done: Math.min(stats.today, goal), goal }),
          ring: Math.min(stats.today / goal, 1),
          onPress: chooseGoal,
        }
      : {
          label: t('reader.home.readToday'),
          value: t(stats.today === 1 ? 'reader.count.pages.one' : 'reader.count.pages.other', { n: stats.today }),
          onPress: chooseGoal,
        },
    ...(juz
      ? []
      : [
          {
            label: t('reader.home.streak'),
            value: t(stats.streak === 1 ? 'reader.count.days.one' : 'reader.count.days.other', { n: stats.streak }),
          },
        ]),
  ];
  return (
    <View style={styles.today}>
      {cells.map((c) => (
        <Pressable
          key={c.label}
          onPress={c.onPress}
          disabled={!c.onPress}
          accessibilityRole={c.onPress ? 'button' : 'text'}
          accessibilityLabel={`${c.label}, ${c.value}`}
          style={({ pressed }) => [
            styles.todayCell,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && { opacity: 0.7 },
          ]}>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {c.label}
          </ThemedText>
          <View style={styles.todayValue}>
            {c.ring !== undefined ? (
              <ProgressRing progress={c.ring} size={18} stroke={2.5}>
                {c.ring >= 1 ? <MaterialCommunityIcons name="check" size={10} color={colors.text} /> : null}
              </ProgressRing>
            ) : null}
            <ThemedText style={styles.todayText} numberOfLines={1}>
              {c.value}
            </ThemedText>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** Surahs people open most, one tap away. */
const QUICK_SURAHS = [18, 36, 67, 55, 56];

export function QuickSurahs() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const { lang } = useT();
  const arabicScript = lang === 'ar' || lang === 'ur';
  const surahs = useMemo(() => getSurahs(db), [db]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.pills}>
      {QUICK_SURAHS.map((n) => {
        const s = surahs[n - 1];
        return (
          <Pressable
            key={n}
            onPressIn={() => readyPage(s.pageStart, 0)}
            onPress={() => openReader(s.pageStart, `s${n}`)}
            accessibilityRole="button"
            accessibilityLabel={t('reader.home.openSurah', { surah: s.name })}
            style={({ pressed }) => [styles.pill, { borderColor: colors.border }, pressed && { opacity: 0.7 }]}>
            {arabicScript ? null : <ThemedText type="small" style={styles.pillLabel}>{s.name}</ThemedText>}
            <ThemedText style={[styles.pillAr, { color: colors.textSecondary }]}>{s.nameArabic}</ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** First visit: choose how to read. Afterwards: a one-line summary that opens the preferences. */
export function ReadingStyle() {
  const colors = useTheme();
  const { t } = useT();
  const chosen = readingStyleChosen.useValue();
  const mode = readingMode.useValue();
  const layout = translationLayout.useValue();
  const tId = translationId.useValue();

  if (!chosen) {
    return (
      <View style={[styles.chooser, { borderColor: colors.border }]}>
        <ThemedText type="smallBold">{t('reader.home.howToRead')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('reader.home.changeAnyTime')}
        </ThemedText>
        <ReadingModeCards
          value={mode}
          onChange={(m) => {
            readingMode.set(m);
            readingStyleChosen.set(true);
          }}
        />
      </View>
    );
  }

  const modeTitle = t(`reader.mode.${mode}.title` as const);
  const translationName = translationById(tId).name;
  const detail =
    mode === 'mushaf'
      ? t('reader.home.printedOnly')
      : mode === 'page'
        ? t(layout === 'side' ? 'reader.home.sideBySide' : 'reader.home.belowPage', { translation: translationName })
        : translationName;
  return (
    <Pressable
      onPress={() => router.push('/reading-settings')}
      accessibilityRole="button"
      accessibilityLabel={t('reader.home.readingAs', { mode: modeTitle })}
      style={[styles.styleRow, { borderColor: colors.border }]}>
      <MaterialCommunityIcons
        name={mode === 'mushaf' ? 'book-open-page-variant-outline' : mode === 'page' ? 'book-open-variant' : 'format-list-text'}
        size={22}
        color={colors.text}
      />
      <View style={styles.flex}>
        <ThemedText type="smallBold">{modeTitle}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
          {detail}
        </ThemedText>
      </View>
      <ThemedText type="smallBold" style={styles.link}>
        {t('reader.change')}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  center: {
    textAlign: 'center',
  },
  content: {
    paddingHorizontal: 24,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: {
    gap: Spacing.three,
    marginBottom: Spacing.two,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconCircle: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    borderRadius: Radius.card,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  heroText: {
    gap: 2,
  },
  today: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  friday: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.three,
    minHeight: 44,
  },
  fridayAr: {
    fontSize: 16,
    lineHeight: 28,
  },
  todayValue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  todayCell: {
    flex: 1,
    gap: 2,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  todayText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 500,
  },
  // The quick row runs to the screen edges.
  bleed: {
    marginHorizontal: -Spacing.edge,
  },
  pills: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.edge,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.three,
    minHeight: 40,
  },
  pillLabel: {
    fontWeight: 500,
  },
  pillAr: {
    fontSize: 16,
    lineHeight: 26,
  },
  heroArabic: {
    fontSize: 26,
    lineHeight: 46,
  },
  track: {
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: 3,
  },
  heroBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  resume: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    minHeight: 40,
    borderRadius: Radius.full,
  },
  chooser: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  styleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.three,
  },
  segments: {
    flexDirection: 'row',
    gap: 22,
    marginTop: 2,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 38,
    borderRadius: Radius.full,
  },
  segmentLabel: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: 600,
    letterSpacing: -0.2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 58,
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  badge: {
    width: 24,
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: 500,
    letterSpacing: -0.2,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  link: {
    textDecorationLine: 'underline',
  },
  rowSpinner: {
    width: 44,
  },
  rowArabic: {
    fontSize: 20,
    lineHeight: 36,
  },
  empty: {
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.six,
    paddingHorizontal: Spacing.four,
  },
});
