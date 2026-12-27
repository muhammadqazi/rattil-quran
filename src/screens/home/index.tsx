import { router, type Href } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playerState, playVerse, togglePlay } from '@/audio/player';
import { Icon } from '@/components/icon';
import { useDrawer } from '@/components/side-drawer';
import { ThemedText } from '@/components/themed-text';
import { NumberCircle } from '@/components/tool-layout';
import { Chip, CircleButton, IconButton, PillButton, Txt } from '@/components/ui';
import { Manrope } from '@/constants/theme';
import { getPageFirstVerse, getSurahs, getVerse } from '@/data/quran-db';
import { getTranslations, translationById, translationState } from '@/data/translations';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { SearchSheet } from '@/screens/search/sheet';
import { place } from '@/tools/location';
import { formatClock, formatCountdown, nextPrayer, prayerName, prayerSettings } from '@/tools/prayer';
import { readyPage } from '@/utils/page-fonts';
import { bookmarks, toggleBookmark, translationId } from '@/utils/reader-prefs';
import { getLastReadPage, subscribeLastRead } from '@/utils/reading-progress';

import { VerseText } from './verse-text';

/** Surahs people open most: Al-Kahf, Ya-Sin, Ar-Rahman, Al-Waqi'ah, Al-Mulk. */
const OFTEN_READ = [18, 36, 55, 56, 67];

/** Opens the reader on a page once its font is ready (or after a short wait). */
const openReader = (page: number) => readyPage(page, 1500).then(() => router.push({ pathname: '/reader', params: { page: String(page) } }));

/**
 * Home: the ayah where you stopped, with Play, Save and Share beside it, one pill to carry on
 * reading, then Surahs, Listen and the surahs people read most. Nothing read yet: Al-Fatiha 1:1.
 * That fills the first screen; scrolling down lists every surah.
 */
export function HomeScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const drawer = useDrawer();
  const { t, lang } = useT();
  const [searching, setSearching] = useState(false);

  const lastPage = useSyncExternalStore(subscribeLastRead, getLastReadPage);
  // Page 1 is where a new reader starts (and where the store begins before anything is read).
  const fresh = lastPage <= 1;
  const key = useMemo(() => (fresh ? '1:1' : getPageFirstVerse(db, lastPage)), [db, fresh, lastPage]);
  const verse = useMemo(() => getVerse(db, key), [db, key]);

  // The reader's chosen translation, once it's on the phone (Pickthall, bundled, until then).
  const tid = translationId.useValue();
  const trReady = translationState.useSelect((s) => s.ready.has(tid));
  const tr = translationById(tid);
  const meaning = useMemo(
    () => (trReady ? getTranslations(db, [key], tid)[0]?.t : undefined) ?? verse.translation,
    [db, key, tid, trReady, verse.translation],
  );
  const meaningRtl = trReady && !!tr.rtl;

  const surahs = useMemo(() => getSurahs(db), [db]);
  const arabicNames = lang === 'ar' || lang === 'ur';
  const surahName = arabicNames ? verse.surah.nameArabic : verse.surah.name;
  const ref = t('home.ref', { surah: surahName, key, page: verse.page });

  const saved = bookmarks.useValue().includes(verse.page);
  const playing = playerState.useSelect((s) => s.status === 'playing' && s.surah === verse.surah.number);

  const openMenu = () => (drawer ? drawer.open() : router.push('/menu'));
  const resume = () => openReader(fresh ? 1 : lastPage);
  const bottom = playerState.useSelect((s) => s.surah !== null) ? 12 : insets.bottom + 12;

  // The first screen keeps the list's own height (measured), so the surahs start just below it.
  const window = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const firstScreen = measured || window.height - insets.top - 44 - bottom;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton icon="menu" label={t('menu.open')} onPress={openMenu} />
        <IconButton icon="search" size={21} label={t('home.search')} onPress={() => setSearching(true)} />
      </View>

      <FlatList
        data={surahs}
        keyExtractor={(x) => String(x.number)}
        style={styles.list}
        contentContainerStyle={[styles.listContent, { paddingBottom: bottom }]}
        showsVerticalScrollIndicator={false}
        onLayout={(e) => setMeasured(e.nativeEvent.layout.height)}
        initialNumToRender={12}
        ListHeaderComponent={
          <View style={[styles.first, { height: firstScreen }]}>
            <PrayerPill />

            <View style={styles.middle}>
              <ScrollView style={styles.flex} nestedScrollEnabled contentContainerStyle={styles.ayahScroll} showsVerticalScrollIndicator={false}>
                <Pressable
                  onPressIn={() => readyPage(verse.page, 0)}
                  onPress={resume}
                  accessibilityRole="button"
                  accessibilityLabel={t(fresh ? 'home.startHere' : 'home.whereStopped', { ref })}
                  style={({ pressed }) => [styles.ayah, pressed && styles.pressed]}>
                  <VerseText glyphs={verse.glyphs} text={verse.text} fontSize={26} lineHeight={56} />
                  {meaning ? <ThemedText style={[styles.meaning, meaningRtl ? styles.rtl : styles.ltr]}>{meaning}</ThemedText> : null}
                  <Txt kind="caption" muted style={styles.ref}>
                    {ref}
                  </Txt>
                </Pressable>
              </ScrollView>

              <View style={styles.rail} accessibilityRole="toolbar">
                <CircleButton
                  primary
                  icon={playing ? 'pause' : 'play'}
                  label={t(playing ? 'home.pause' : 'home.listenFrom')}
                  onPress={() => (playing ? togglePlay() : playVerse(key))}
                />
                <CircleButton
                  icon="bookmark"
                  active={saved}
                  label={t(saved ? 'home.saved' : 'home.save')}
                  onPress={() => toggleBookmark(verse.page)}
                />
                <CircleButton icon="share" label={t('home.share')} onPress={() => router.push(`/share?key=${encodeURIComponent(key)}` as Href)} />
              </View>
            </View>

            <PillButton label={t(fresh ? 'home.start' : 'home.continue')} icon="book" height={44} onPress={resume} style={styles.continue} />

            <View style={[styles.browse, { borderTopColor: colors.divider }]}>
              <View style={styles.links}>
                <Pressable
                  accessibilityRole="link"
                  hitSlop={8}
                  onPress={() => router.navigate('/quran')}
                  style={({ pressed }) => pressed && styles.pressed}>
                  <ThemedText style={styles.link}>{t('home.surahs')}</ThemedText>
                </Pressable>
                <Pressable
                  accessibilityRole="link"
                  hitSlop={8}
                  onPress={() => router.navigate('/audio')}
                  style={({ pressed }) => pressed && styles.pressed}>
                  <ThemedText style={styles.link}>{t('home.listen')}</ThemedText>
                </Pressable>
              </View>
              <Txt kind="caption" muted style={styles.oftenLabel}>
                {t('home.oftenRead')}
              </Txt>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsBleed} contentContainerStyle={styles.chips}>
                {OFTEN_READ.map((n) => {
                  const s = surahs[n - 1];
                  if (!s) return null;
                  return <Chip key={n} label={arabicNames ? s.nameArabic : s.name} onPress={() => openReader(s.pageStart)} />;
                })}
              </ScrollView>
            </View>
            <Txt kind="caption" muted style={styles.allLabel}>
              {t('search.surahCount', { n: surahs.length })}
            </Txt>
          </View>
        }
        renderItem={({ item: x }) => (
          <Pressable
            onPressIn={() => readyPage(x.pageStart, 0)}
            onPress={() => openReader(x.pageStart)}
            accessibilityRole="button"
            accessibilityLabel={arabicNames ? x.nameArabic : x.name}
            style={({ pressed }) => [styles.row, { borderBottomColor: colors.divider }, pressed && styles.pressed]}>
            <NumberCircle n={x.number} />
            <ThemedText numberOfLines={1} style={styles.rowTitle}>
              {arabicNames ? x.nameArabic : x.name}
            </ThemedText>
            {arabicNames ? null : <ThemedText style={[styles.rowArabic, { color: colors.textSecondary }]}>{x.nameArabic}</ThemedText>}
          </Pressable>
        )}
      />

      <SearchSheet visible={searching} onClose={() => setSearching(false)} />
    </View>
  );
}

/** The next prayer and how long until it; sets up a place when there isn't one. */
function PrayerPill() {
  const colors = useTheme();
  const { t } = useT();
  const now = useNow(30_000);
  const where = place.useValue();
  const settings = prayerSettings.useValue();
  const next = where ? nextPrayer(where, now, settings) : null;
  const countdown = next
    ? t('home.prayerIn', {
        time: formatCountdown(next.time.getTime() - now.getTime()),
      })
    : '';
  return (
    <Pressable
      onPress={() => router.push(next ? '/prayer' : '/location')}
      accessibilityRole="button"
      accessibilityLabel={
        next
          ? t('home.prayerLabel', {
              prayer: prayerName(next.name),
              time: formatClock(next.time),
              countdown,
            })
          : t('home.setPlace')
      }
      style={({ pressed }) => [styles.prayer, { borderColor: colors.border }, pressed && styles.pressed]}>
      <Icon name="clock" size={14} color={colors.text} />
      {next ? (
        <Txt kind="caption">
          {prayerName(next.name)} {formatClock(next.time)}{' '}
          <Txt kind="caption" muted>
            {countdown}
          </Txt>
        </Txt>
      ) : (
        <Txt kind="caption">{t('home.setPlace')}</Txt>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24 },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  header: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: -10,
  },
  prayer: {
    marginTop: 8,
    alignSelf: 'center',
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  middle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  ayahScroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: 16 },
  ayah: { alignItems: 'center' },
  meaning: {
    marginTop: 18,
    fontFamily: Manrope.medium,
    fontSize: 17,
    lineHeight: 25,
    letterSpacing: -0.2,
  },
  // A translation keeps its own direction, centred either way.
  ltr: { writingDirection: 'ltr', textAlign: 'center' },
  rtl: { writingDirection: 'rtl', textAlign: 'center' },
  ref: { marginTop: 14, textAlign: 'center' },
  rail: { gap: 14 },
  continue: { alignSelf: 'center', paddingStart: 16, paddingEnd: 20 },
  browse: { marginTop: 22, paddingTop: 16, borderTopWidth: 1 },
  links: { flexDirection: 'row', gap: 28 },
  link: {
    fontFamily: Manrope.semibold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  oftenLabel: { marginTop: 14, marginBottom: 8 },
  chipsBleed: { marginEnd: -24 },
  chips: { gap: 8, paddingEnd: 24 },
  // Full width, so the chips can run to the edge; the padding comes back inside.
  list: { marginHorizontal: -24 },
  listContent: { paddingHorizontal: 24 },
  first: { paddingBottom: 12 },
  allLabel: { marginTop: 'auto', paddingTop: 20, paddingBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 4, borderBottomWidth: 1 },
  rowTitle: { flex: 1, fontFamily: Manrope.medium, fontSize: 16, lineHeight: 21, letterSpacing: -0.2 },
  rowArabic: { fontSize: 18, lineHeight: 30 },
});
