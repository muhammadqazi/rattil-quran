import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { playerState } from '@/audio/player';
import { MiniPlayer } from '@/components/mini-player';
import { useTheme } from '@/hooks/use-theme';

export type AppTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * The redesign has no tab bar: the full-screen menu (`/menu`) moves between Home, Audio,
 * Mosques and Alerts. What's left here is the mini player, an outlined pill along the bottom
 * while a recitation is loaded, and nothing otherwise.
 */
export function AppTabBar({ insets }: AppTabBarProps) {
  const colors = useTheme();
  const hasAudio = playerState.useSelect((s) => s.surah !== null);
  if (!hasAudio) return null;
  return (
    <View style={[styles.wrap, { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={[styles.player, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <MiniPlayer />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 8 },
  player: { height: 56, borderRadius: 28, borderWidth: 1, overflow: 'hidden' },
});
