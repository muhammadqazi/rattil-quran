import * as Haptics from 'expo-haptics';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { useDrawer } from '@/components/side-drawer';
import { Header, IconButton, Type } from '@/components/ui';
import { Manrope, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Key } from '@/i18n';
import { place } from '@/tools/location';
import { distanceToKaaba, qiblaBearing } from '@/tools/prayer';
import { LocationPrompt } from '@/screens/tools/prayer';
import { goBack } from '@/utils/navigation';

const SIZE = 300;
const C = SIZE / 2;
/** Within this many degrees the phone counts as facing the Qibla. */
const ALIGNED = 4;

/** Which way the phone is pointing, when the device has a compass. */
function useHeading(): number | null {
  const [heading, setHeading] = useState<number | null>(null);
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let live = true;
    Location.watchHeadingAsync((h) => {
      const deg = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
      if (live && deg >= 0) setHeading(deg);
    })
      .then((s) => {
        if (live) sub = s;
        else s.remove();
      })
      .catch(() => {});
    return () => {
      live = false;
      sub?.remove();
    };
  }, []);
  return heading;
}

/** Compass pointing to the Kaaba, with the bearing and distance. */
export function QiblaScreen() {
  const colors = useTheme();
  const { t, tag, rtl } = useT();
  const where = place.useValue();
  const heading = useHeading();
  const wasAligned = useRef(false);
  const insets = useSafeAreaInsets();
  const drawer = useDrawer();

  const bearing = where ? qiblaBearing(where) : 0;
  // Angle of the Qibla relative to the top of the phone.
  const relative = heading === null ? bearing : (((bearing - heading) % 360) + 360) % 360;
  const off = Math.min(relative, 360 - relative);
  const aligned = heading !== null && off <= ALIGNED;

  useEffect(() => {
    if (aligned && !wasAligned.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    wasAligned.current = aligned;
  }, [aligned]);

  if (!where) return <LocationPrompt />;

  const dialRotation = heading === null ? 0 : -heading;
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + Spacing.three }]}>
      <Header
        left={
          router.canGoBack() ? (
            <IconButton icon="back" label={t('common.back')} onPress={goBack} />
          ) : (
            <IconButton icon="menu" label={t('common.menu')} onPress={() => drawer?.open()} />
          )
        }
        title={t('prayer.qibla.title')}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ThemedText style={styles.degrees}>{Math.round(bearing)}°</ThemedText>
      {heading === null ? null : (
        <ThemedText style={styles.turn}>
          {aligned ? t('prayer.qibla.facing') : t(relative <= 180 ? 'prayer.qibla.turnRight' : 'prayer.qibla.turnLeft', { deg: Math.round(off) })}
        </ThemedText>
      )}
      <ThemedText themeColor="textSecondary" style={[Type.caption, styles.center]}>
        {t('prayer.qibla.clockwise')}
      </ThemedText>

      <View style={styles.compass} accessible accessibilityLabel={t('prayer.qibla.a11y', { deg: Math.round(bearing) })}>
        <Svg width={SIZE} height={SIZE}>
          <G rotation={dialRotation} origin={`${C}, ${C}`}>
            <Circle cx={C} cy={C} r={C - 1} stroke={colors.border} strokeWidth={1} fill="none" />
            <Circle cx={C} cy={C} r={104} stroke={colors.divider} strokeWidth={1} fill="none" />
            {ticks.map((t) => (
              <Line
                key={t}
                x1={C}
                y1={8}
                x2={C}
                y2={t % 90 === 0 ? 26 : t % 30 === 0 ? 20 : 14}
                stroke={t === 0 ? colors.text : t % 30 === 0 ? colors.textSecondary : colors.textTertiary}
                strokeWidth={t % 90 === 0 ? 1.5 : 1}
                transform={`rotate(${t} ${C} ${C})`}
              />
            ))}
            {(['n', 'e', 's', 'w'] as const).map((l, i) => (
              <SvgText
                key={l}
                x={C}
                y={46}
                fill={l === 'n' ? colors.text : colors.textSecondary}
                fontSize={15}
                fontFamily={rtl ? undefined : Manrope.medium}
                fontWeight={rtl ? '600' : undefined}
                textAnchor="middle"
                transform={`rotate(${i * 90} ${C} ${C})`}>
                {t(`prayer.qibla.${l}` as Key)}
              </SvgText>
            ))}
            {/* The Qibla marker on the dial: a small Kaaba. */}
            <G transform={`rotate(${bearing} ${C} ${C})`}>
              <Line x1={C} y1={C} x2={C} y2={70} stroke={colors.text} strokeWidth={2} strokeLinecap="round" />
              <Path d={`M ${C - 13} 44 h 26 v 24 h -26 Z`} fill={colors.text} />
              <Path d={`M ${C - 13} 50 h 26 v 4 h -26 Z`} fill={colors.background} />
            </G>
          </G>
          {/* Fixed pointer: the top of the phone. */}
          <Path d={`M ${C} 0 l -8 -0 l 8 14 l 8 -14 Z`} fill={aligned ? colors.text : colors.textTertiary} />
          <Circle cx={C} cy={C} r={5} fill={colors.text} />
        </Svg>
      </View>

      <View style={styles.spacer} />
      <ThemedText themeColor="textSecondary" style={[Type.caption, styles.center]}>
        {t('prayer.qibla.distance', { place: where.name, km: Math.round(distanceToKaaba(where)).toLocaleString(tag) })}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={[Type.caption, styles.center]}>
        {heading === null ? t('prayer.qibla.noCompass') : t('prayer.qibla.calibrate')}
      </ThemedText>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    paddingTop: 36,
    paddingHorizontal: 24,
    gap: 6,
  },
  spacer: {
    flexGrow: 1,
  },
  turn: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: 500,
    letterSpacing: -0.2,
    textAlign: 'center',
  },
  compass: {
    // A compass is geometry, not reading order: never mirrored for right-to-left languages.
    direction: 'ltr',
    width: SIZE,
    height: SIZE,
    marginTop: 38,
    marginBottom: Spacing.four,
  },
  center: {
    textAlign: 'center',
    paddingHorizontal: Spacing.three,
  },
  degrees: {
    fontSize: 64,
    lineHeight: 70,
    fontWeight: 600,
    letterSpacing: -2.5,
  },
});
