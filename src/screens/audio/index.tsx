import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Loader } from '@/components/loader';
import { playerState, togglePlay } from '@/audio/player';
import { findReciter, preferredReciterId, useReciters, type Reciter } from '@/audio/reciters';
import { downloadsVersion, reciterIdsWithDownloads } from '@/audio/tracks';
import { Icon } from '@/components/icon';
import { ListRow, SectionLabel } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { CircleButton, IconButton, Txt } from '@/components/ui';
import { Manrope, Radius, Spacing } from '@/constants/theme';
import { getSurahs } from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/** How many of the long mp3quran list show before "Show all". */
const PREVIEW = 25;

const openReciter = (r: Reciter) => router.push({ pathname: '/reciter/[id]', params: { id: r.id } });

/** The Listen tab: what's playing, reciters (verse-synced first), and offline downloads. */
export function AudioScreen() {
  const colors = useTheme();
  const { t } = useT();
  const { timed, more, failed, retry } = useReciters();
  const preferred = preferredReciterId.useValue();
  const playing = playerState.useValue();
  const dlVersion = downloadsVersion.useValue();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const db = useSQLiteContext();
  const surahs = useMemo(() => getSurahs(db), [db]);

  const q = query.trim().toLowerCase();
  const match = (r: Reciter) => !q || r.name.toLowerCase().includes(q) || r.style.toLowerCase().includes(q);
  const timedShown = timed.filter(match);
  const moreShown = useMemo(() => (more ?? []).filter(match), [more, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const moreVisible = q || showAll ? moreShown : moreShown.slice(0, PREVIEW);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read after downloads change
  const downloaded = useMemo(() => reciterIdsWithDownloads(), [dlVersion, more]);

  const row = (r: Reciter, last: boolean) => {
    const selected = r.id === preferred;
    return (
      <ListRow
        key={r.id}
        title={r.name}
        subtitle={r.style}
        trailing={selected ? <Icon name="check" size={20} color={colors.text} /> : undefined}
        onPress={() => openReciter(r)}
        last={last}
        selected={selected}
      />
    );
  };

  const progress = playing.duration > 0 ? Math.min(playing.position / playing.duration, 1) : 0;
  const nowSurah = playing.surah ? surahs[playing.surah - 1] : undefined;

  return (
    <Screen
      title={t('audio.listen.title')}
      leading="menu"
      accessory={<IconButton icon={searching ? 'close' : 'search'} size={searching ? 20 : 21} label={t('audio.listen.search')} onPress={() => {
        setSearching((v) => !v);
        setQuery('');
      }} />}>
      {searching ? (
        <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Icon name="search" size={18} color={colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('audio.listen.search')}
            placeholderTextColor={colors.textTertiary}
            autoCorrect={false}
            autoFocus
            clearButtonMode="while-editing"
            style={[styles.input, { color: colors.text }]}
          />
        </View>
      ) : null}

      {!q && playing.surah && playing.reciter ? (
        <Pressable
          onPress={() => router.push('/player')}
          style={({ pressed }) => [styles.nowPlaying, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={t('audio.listen.openNowPlaying')}>
          <View style={styles.flex}>
            <Txt kind="caption" muted>
              {playing.status === 'playing'
                ? t('audio.listen.nowPlaying')
                : playing.status === 'loading'
                  ? t('audio.listen.loading')
                  : t('audio.listen.paused')}
            </Txt>
            <View style={styles.nowTitle}>
              <ThemedText numberOfLines={1} style={styles.nowName}>
                {nowSurah?.name ?? t('audio.listen.surah', { n: playing.surah })}
              </ThemedText>
              {nowSurah ? <ThemedText style={[styles.nowArabic, { color: colors.textSecondary }]}>{nowSurah.nameArabic}</ThemedText> : null}
            </View>
            <Txt kind="caption" muted numberOfLines={1}>
              {playing.reciter.name}
            </Txt>
            <View style={[styles.track, { backgroundColor: colors.border }]}>
              <View style={[styles.trackFill, { width: `${progress * 100}%`, backgroundColor: colors.text }]} />
            </View>
          </View>
          <CircleButton
            primary
            size={56}
            icon={playing.status === 'playing' ? 'pause' : 'play'}
            busy={playing.status === 'loading'}
            label={playing.status === 'playing' ? t('audio.pause') : t('audio.play')}
            onPress={togglePlay}
          />
        </Pressable>
      ) : null}

      {!q && downloaded.length ? (
        <View style={styles.section}>
          <SectionLabel>{t('audio.listen.downloaded')}</SectionLabel>
          {downloaded.map((id, i) => {
            const r = findReciter(id);
            return r ? row(r, i === downloaded.length - 1) : null;
          })}
        </View>
      ) : null}

      {timedShown.length ? (
        <View style={styles.section}>
          <SectionLabel>{t('audio.listen.followsAlong')}</SectionLabel>
          {timedShown.map((r, i) => row(r, i === timedShown.length - 1))}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionLabel>{more ? t('audio.listen.moreCount', { n: more.length }) : t('audio.listen.more')}</SectionLabel>
        {more ? (
          <>
            {moreVisible.map((r, i) => row(r, i === moreVisible.length - 1))}
            {!q && !showAll && moreShown.length > PREVIEW ? (
              <Pressable onPress={() => setShowAll(true)} style={styles.showAll} accessibilityRole="button">
                <ThemedText style={styles.showAllLabel}>{t('audio.listen.showAll', { n: moreShown.length })}</ThemedText>
              </Pressable>
            ) : null}
            {q && !moreShown.length && !timedShown.length ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
                {t('audio.listen.noMatch', { query: query.trim() })}
              </ThemedText>
            ) : null}
          </>
        ) : failed ? (
          <Pressable onPress={retry} style={styles.note} accessibilityRole="button">
            <ThemedText type="small" themeColor="textSecondary">
              {t('audio.listen.offline')}
            </ThemedText>
          </Pressable>
        ) : (
          <Loader color={colors.text} style={styles.note} />
        )}
      </View>
    </Screen>
  );
}

/** Initials in a thin ring, standing in for a portrait. */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const colors = useTheme();
  const initials = name
    .replace(/[^A-Za-z\s-]/g, '')
    .split(/[\s-]+/)
    .filter((w) => w && !/^(al|as|ar|ash|ad|an|at|abu|bin|ibn)$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, borderColor: colors.border, backgroundColor: colors.surface },
      ]}>
      <ThemedText type="small" style={styles.initials}>
        {initials || '·'}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  nowPlaying: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginTop: 8,
  },
  nowTitle: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 4,
  },
  nowName: {
    flexShrink: 1,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: 600,
    letterSpacing: -0.6,
  },
  nowArabic: {
    fontSize: 20,
    lineHeight: 40,
  },
  track: {
    height: 2,
    marginTop: 10,
    flexDirection: 'row',
  },
  trackFill: {
    height: 2,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    minHeight: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontFamily: Manrope.regular,
    fontSize: 16,
    paddingVertical: Spacing.two + 2,
  },
  section: {},
  showAll: {
    paddingVertical: Spacing.three,
  },
  showAllLabel: {
    fontSize: 15,
    fontWeight: 600,
  },
  initials: {
    fontWeight: 500,
  },
  note: {
    paddingVertical: Spacing.three,
  },
  avatar: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
