import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { playerState, togglePlay } from '@/audio/player';
import { ThemedText } from '@/components/themed-text';
import { CircleButton, Type } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getSurahs } from '@/data/quran-db';
import { useT } from '@/i18n';

/** Compact now-playing pill along the bottom while a recitation is loaded. */
export function MiniPlayer({ compact }: { compact?: boolean }) {
  const db = useSQLiteContext();
  const { t } = useT();
  // Only what's shown here, so the bar doesn't re-render with every position update.
  const s = {
    surah: playerState.useSelect((x) => x.surah),
    reciter: playerState.useSelect((x) => x.reciter),
    verseKey: playerState.useSelect((x) => x.verseKey),
    status: playerState.useSelect((x) => x.status),
  };
  const surahs = useMemo(() => getSurahs(db), [db]);
  if (!s.surah || !s.reciter) return null;
  const surah = surahs[s.surah - 1];

  return (
    <Pressable
      onPress={() => router.push('/player')}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={t('common.player.nowPlaying', { surah: surah.name, reciter: s.reciter.name })}>
      <View style={styles.text}>
        <ThemedText numberOfLines={1} style={Type.label}>
          {surah.name}
          {s.verseKey ? (
            <ThemedText themeColor="textSecondary" style={Type.small}>
              {'  '}
              {s.verseKey}
            </ThemedText>
          ) : null}
        </ThemedText>
        {compact ? null : (
          <ThemedText themeColor="textSecondary" numberOfLines={1} style={Type.caption}>
            {s.reciter.name}
          </ThemedText>
        )}
      </View>
      <CircleButton
        primary
        size={40}
        icon={s.status === 'playing' ? 'pause' : 'play'}
        busy={s.status === 'loading'}
        label={s.status === 'playing' ? t('common.pause') : t('common.play')}
        onPress={togglePlay}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingStart: 20,
    paddingEnd: 7,
    gap: Spacing.two,
  },
  text: {
    flex: 1,
  },
});
