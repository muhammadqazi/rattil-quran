import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  cycleRepeat,
  followRecitation,
  PLAYBACK_RATES,
  playerState,
  seekTo,
  setRate,
  setSleep,
  stepSurah,
  stepVerse,
  stop,
  togglePlay,
  type SleepTimer,
} from '@/audio/player';
import { Icon } from '@/components/icon';
import { SeekBar } from '@/components/seek-bar';
import { ThemedText } from '@/components/themed-text';
import { CircleButton, Header, IconButton, PillButton, Type } from '@/components/ui';
import { Fonts, MaxContentWidth, Spacing } from '@/constants/theme';
import { getSurahs, getVerse } from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { useVerseDetail } from '@/hooks/use-translation';
import { useT, type Key } from '@/i18n';
import { pageFontFamily, readyPage, usePageFont } from '@/utils/page-fonts';
import { scaled, useReadingScale } from '@/utils/reader-prefs';
import { goBack } from '@/utils/navigation';

const SLEEP_OPTIONS: SleepTimer[] = [null, 15, 30, 60, 'surah'];
const sleepLabel = (t: ReturnType<typeof useT>['t'], s: SleepTimer) =>
  s === null ? t('audio.player.sleep') : s === 'surah' ? t('audio.player.sleepSurah') : t('audio.player.sleepMinutes', { n: s });

export const formatTime = (seconds: number) => {
  const t = Math.max(0, Math.floor(seconds));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
};

/** Full player: the verse being recited with its meaning, and every playback control. */
export function NowPlayingScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const s = playerState.useValue();
  const follow = followRecitation.useValue();
  const surahs = useMemo(() => getSurahs(db), [db]);
  const surah = s.surah ? surahs[s.surah - 1] : null;
  // On a wide screen (iPad) the verse sits larger in the middle of the open space.
  const wide = useReadingScale() > 1;

  if (!surah || !s.reciter) {
    return (
      <View style={[styles.empty, { backgroundColor: colors.background }]}>
        <ThemedText themeColor="textSecondary">{t('audio.player.nothing')}</ThemedText>
        <PillButton variant="outline" height={48} label={t('audio.close')} onPress={() => goBack()} />
      </View>
    );
  }

  const nextRate = PLAYBACK_RATES[(PLAYBACK_RATES.indexOf(s.rate) + 1) % PLAYBACK_RATES.length];
  const nextSleep = SLEEP_OPTIONS[(SLEEP_OPTIONS.indexOf(s.sleep) + 1) % SLEEP_OPTIONS.length];
  const openMushaf = () => {
    const page = s.verseKey ? getVerse(db, s.verseKey).page : surah.pageStart;
    readyPage(page).then(() => router.dismissTo({ pathname: '/reader', params: { page: String(page) } }));
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + Spacing.three }]}>
      <Header
        left={<IconButton icon="close" size={20} label={t('audio.close')} onPress={() => goBack()} />}
        title={t('audio.player.nowPlaying')}
        right={
          <IconButton
            icon="stop"
            size={18}
            label={t('audio.player.stopClose')}
            onPress={() => {
              stop();
              goBack();
            }}
          />
        }
      />

      <ScrollView contentContainerStyle={[styles.body, wide && styles.bodyWide]} showsVerticalScrollIndicator={false}>
        {s.timed && s.verseKey ? (
          <CurrentVerse verseKey={s.verseKey} />
        ) : (
          <View style={styles.untimedBlock}>
            <ThemedText style={[styles.arabicName, { color: colors.text }]}>{surah.nameArabic}</ThemedText>
            <ThemedText themeColor="textSecondary" style={[Type.small, styles.center]}>
              {t('audio.player.untimed')}
            </ThemedText>
          </View>
        )}
        {s.error ? (
          <ThemedText style={[Type.small, styles.center, { color: colors.text }]}>{t('audio.player.error', { error: s.error })}</ThemedText>
        ) : null}
      </ScrollView>

      <View style={styles.controlsArea}>
        <View style={styles.info}>
          <View style={styles.flex}>
            <ThemedText numberOfLines={1} style={styles.surahName}>
              {surah.name}
              {s.verseKey ? <ThemedText themeColor="textSecondary" style={styles.verseKey}>{`  ${s.verseKey}`}</ThemedText> : null}
            </ThemedText>
            <ThemedText themeColor="textSecondary" numberOfLines={1} style={Type.small}>
              {s.reciter.name} · {s.reciter.style}
            </ThemedText>
          </View>
          <CircleButton icon="book" size={44} label={t('audio.player.mushaf')} onPress={openMushaf} />
        </View>

        <View style={[styles.ltr, styles.seek]}>
          <SeekBar value={s.position} max={s.duration} onSeek={seekTo} label={t('audio.player.position')} />
          <View style={styles.times}>
            <ThemedText themeColor="textSecondary" style={styles.time}>
              {formatTime(s.position)}
            </ThemedText>
            <ThemedText themeColor="textSecondary" style={styles.time}>
              {s.duration ? formatTime(s.duration) : '--:--'}
            </ThemedText>
          </View>
        </View>

        {/* Media controls keep their order in every language, like the seek bar above. */}
        <View style={[styles.transport, styles.ltr]}>
          <View>
            <IconButton
              icon="repeat"
              size={20}
              color={s.repeat === 'off' ? colors.textSecondary : colors.text}
              label={t(`audio.player.repeat.${s.repeat}` as Key)}
              onPress={cycleRepeat}
            />
            {s.repeat === 'verse' ? <ThemedText style={[styles.repeatOne, { color: colors.text }]}>1</ThemedText> : null}
          </View>
          <CircleButton icon="prev" size={56} label={s.timed ? t('audio.player.prevVerse') : t('audio.player.back10')} onPress={() => stepVerse(-1)} />
          <CircleButton
            primary
            size={76}
            icon={s.status === 'playing' ? 'pause' : 'play'}
            busy={s.status === 'loading'}
            label={s.status === 'playing' ? t('audio.pause') : t('audio.play')}
            onPress={togglePlay}
          />
          <CircleButton icon="next" size={56} label={s.timed ? t('audio.player.nextVerse') : t('audio.player.forward10')} onPress={() => stepVerse(1)} />
          <IconButton
            icon="clock"
            size={20}
            color={s.sleep === null ? colors.textSecondary : colors.text}
            label={sleepLabel(t, s.sleep)}
            onPress={() => setSleep(nextSleep)}
          />
        </View>

        <View style={styles.secondary}>
          <SmallChip label={t('audio.player.prevSurah')} icon="back" onPress={() => stepSurah(-1)} disabled={surah.number <= 1} />
          <SmallChip label={t('tools.player.speedChip', { rate: s.rate })} onPress={() => setRate(nextRate)} />
          {s.sleep !== null ? <SmallChip label={sleepLabel(t, s.sleep)} active onPress={() => setSleep(nextSleep)} /> : null}
          {s.timed ? <SmallChip label={t('tools.player.followChip')} active={follow} onPress={() => followRecitation.set((f) => !f)} /> : null}
          <SmallChip label={t('audio.player.nextSurah')} icon="forward" onPress={() => stepSurah(1)} disabled={surah.number >= 114} />
        </View>
      </View>
    </View>
  );
}

function CurrentVerse({ verseKey }: { verseKey: string }) {
  const colors = useTheme();
  const scale = useReadingScale();
  const verse = useVerseDetail(verseKey);
  const pages = [...new Set(verse.glyphs.map((g) => g.page))];
  const first = usePageFont(pages[0]);
  const last = usePageFont(pages[pages.length - 1]);
  const ready = first.state === 'ready' && last.state === 'ready';

  return (
    <View style={styles.verse}>
      {ready ? (
        <View style={styles.glyphs} accessible accessibilityLabel={verse.text} accessibilityLanguage="ar">
          {verse.glyphs.map((g, i) => (
            <ThemedText key={i} style={[styles.glyph, scaled(styles.glyph, scale), { fontFamily: pageFontFamily(g.page), color: colors.pageText }]}>
              {g.code}
            </ThemedText>
          ))}
        </View>
      ) : null}
      <ThemedText style={[styles.translation, scaled(styles.translation, scale), { color: colors.translationText }]}>
        <ThemedText style={[styles.translation, scaled(styles.translation, scale), { color: colors.pageText, fontWeight: 700 }]}>{verse.ayah}. </ThemedText>
        {verse.translation}
      </ThemedText>
    </View>
  );
}

/** The player's 36pt option chips; with an icon only, it's a round previous/next surah button. */
function SmallChip({
  label,
  onPress,
  active,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  icon?: 'back' | 'forward';
}) {
  const colors = useTheme();
  const fg = active ? colors.onAccent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active, disabled: !!disabled }}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        icon && styles.chipRound,
        active ? { backgroundColor: colors.accent } : { borderWidth: 1, borderColor: colors.border },
        (pressed || disabled) && { opacity: disabled ? 0.35 : 0.6 },
      ]}>
      {icon ? <Icon name={icon} size={16} color={fg} /> : <ThemedText style={[styles.chipLabel, { color: fg }]}>{label}</ThemedText>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  body: {
    paddingHorizontal: 28,
    paddingVertical: Spacing.four,
    flexGrow: 1,
    justifyContent: 'center',
  },
  bodyWide: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  untimedBlock: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  arabicName: {
    fontSize: 40,
    lineHeight: 72,
    textAlign: 'center',
  },
  link: {
    fontWeight: 600,
  },
  center: {
    textAlign: 'center',
  },
  verse: {
    gap: 18,
  },
  glyphs: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  glyph: {
    fontSize: 28,
    lineHeight: 58,
  },
  translation: {
    fontFamily: Fonts.sans,
    fontWeight: 400,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  controlsArea: {
    paddingHorizontal: 24,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  info: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  surahName: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 600,
    letterSpacing: -0.5,
  },
  verseKey: {
    fontSize: 15,
    fontWeight: 400,
    letterSpacing: 0,
  },
  seek: {
    marginTop: 14,
  },
  ltr: {
    direction: 'ltr',
  },
  times: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -4,
  },
  time: {
    fontSize: 12,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  transport: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  repeatOne: {
    position: 'absolute',
    top: 4,
    right: 6,
    fontSize: 9,
    lineHeight: 11,
    fontWeight: 700,
  },
  secondary: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 20,
  },
  chip: {
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRound: {
    width: 36,
    paddingHorizontal: 0,
  },
  chipLabel: {
    fontSize: 13,
    lineHeight: 18,
  },
});
