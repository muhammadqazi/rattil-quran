import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, G, LinearGradient, Path, Pattern, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { LogoMark } from '@/components/logo-mark';
import { ThemedText } from '@/components/themed-text';
import { Type } from '@/components/ui';
import { useTheme } from '@/hooks/use-theme';
import { t, useT } from '@/i18n';

const ENTER_MS = 900;
const HOLD_MS = 1250;
const EXIT_MS = 380;

/**
 * The striped band ribbon (after ClassNest's splash), in greys: seven bands from white through
 * grey to near black, each with a faint silk stripe. It runs the full height of the screen,
 * curving in near the top and keeping to the outer edge lower down, clear of the logo.
 */
const BANDS: [offset: number, width: number, grad: string][] = [
  [0, 150, 'a'],
  [120, 120, 'b'],
  [225, 105, 'c'],
  [320, 90, 'd'],
  [400, 80, 'e'],
  [470, 70, 'f'],
  [530, 60, 'g'],
];
const GRADS: Record<string, [string, string]> = {
  a: ['#FFFFFF', '#E4E4E4'],
  b: ['#E4E4E4', '#B8B8B8'],
  c: ['#9A9A9A', '#5A5A5A'],
  d: ['#3A3A3A', '#121212'],
  e: ['#1C1C1C', '#303030'],
  f: ['#C8C8C8', '#F2F2F2'],
  g: ['#FFFFFF', '#D6D6D6'],
};
const W = 600;
const H = 1000;
/** Bands are drawn thinner than the drawing's own widths so the stack fits a phone. */
const SCALE = 0.6;

function bandPath(dx: number, p: number): string {
  'worklet';
  const lag = p + dx * 0.0028;
  const o = dx * 0.26;
  const r = (v: number) => Math.round(v * 10) / 10;
  return (
    `M ${r(W * 0.6 + o + 24 * Math.sin(lag))} -140 ` +
    `C ${r(W * 0.35 + o + 50 * Math.cos(lag + 0.7))} ${r(H * 0.25 + 36 * Math.sin(lag + 1.4))}, ` +
    `${r(W * 1.15 + o + 40 * Math.sin(lag + 0.4))} ${r(H * 0.5 + 44 * Math.cos(lag + 0.9))}, ` +
    `${r(W * 0.85 + o + 20 * Math.cos(lag + 2))} ${H + 140}`
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

function Band({ dx, width, stroke, phase }: { dx: number; width: number; stroke: string; phase: SharedValue<number> }) {
  const props = useAnimatedProps(() => ({ d: bandPath(dx, phase.get()) }));
  return <AnimatedPath animatedProps={props} d={bandPath(dx, 0)} stroke={stroke} strokeWidth={width} strokeLinecap="round" fill="none" />;
}

function Ribbon({ width, height, phase, mirror }: { width: number; height: number; phase: SharedValue<number>; mirror: boolean }) {
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      style={mirror ? { transform: [{ scaleX: -1 }] } : undefined}>
      <Defs>
        {Object.entries(GRADS).map(([k, [a, b]]) => (
          <LinearGradient key={k} id={`rb-${k}`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={a} />
            <Stop offset="1" stopColor={b} />
          </LinearGradient>
        ))}
        <Pattern id="rb-silk" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
          <Path d="M0 0V7" stroke="#FFFFFF" strokeOpacity={0.14} strokeWidth={1.2} />
        </Pattern>
      </Defs>
      {BANDS.map(([dx, sw, g]) => (
        <G key={dx}>
          <Band dx={dx} width={sw * SCALE} stroke={`url(#rb-${g})`} phase={phase} />
          <Band dx={dx} width={sw * SCALE} stroke="url(#rb-silk)" phase={phase} />
        </G>
      ))}
    </Svg>
  );
}

/**
 * First thing after the native splash: the same screen with the رتّل mark in the middle, then the
 * grey ribbon slides in and sways while the name and one short line appear at the bottom, and the
 * whole thing fades into the app (about 1.6 s). With Reduce Motion the ribbon is drawn still and
 * the screen simply fades out.
 */
export function AnimatedSplash({ onFinish }: { onFinish: () => void }) {
  const colors = useTheme();
  const { rtl } = useT();
  const reduce = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const enter = useSharedValue(reduce ? 1 : 0);
  const phase = useSharedValue(0);
  const name = useSharedValue(reduce ? 1 : 0);
  const fade = useSharedValue(1);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    const done = (ok?: boolean) => {
      'worklet';
      if (ok) scheduleOnRN(onFinish);
    };
    if (reduce) {
      fade.set(withDelay(500, withTiming(0, { duration: EXIT_MS }, done)));
      return;
    }
    const ease = Easing.bezier(0.23, 1, 0.32, 1);
    enter.set(withTiming(1, { duration: ENTER_MS, easing: ease }));
    phase.set(withTiming(1.4, { duration: HOLD_MS + EXIT_MS, easing: Easing.inOut(Easing.sin) }));
    name.set(withDelay(260, withTiming(1, { duration: 520, easing: ease })));
    fade.set(withDelay(HOLD_MS, withTiming(0, { duration: EXIT_MS }, done)));
  }, [reduce, enter, phase, name, fade, onFinish]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));
  const ribbonStyle = useAnimatedStyle(() => ({
    opacity: enter.get(),
    transform: [{ translateX: (1 - enter.get()) * 60 * (rtl ? -1 : 1) }, { translateY: (1 - enter.get()) * -50 }],
  }));
  const nameStyle = useAnimatedStyle(() => ({ opacity: name.get(), transform: [{ translateY: (1 - name.get()) * 10 }] }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: colors.splashBackground }, rootStyle]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, ribbonStyle]}>
        <Ribbon width={width} height={height} phase={phase} mirror={rtl} />
      </Animated.View>
      <View style={styles.center}>
        <LogoMark height={88} color={colors.splashLogo} />
      </View>
      <Animated.View style={[styles.foot, { bottom: insets.bottom + 28 }, nameStyle]}>
        <ThemedText style={[Type.label, styles.name, { color: colors.splashText }]}>{t('menu.appName')}</ThemedText>
        <ThemedText themeColor="textSecondary" style={Type.caption}>
          {t('splash.tagline')}
        </ThemedText>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 100 },
  center: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  foot: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 2 },
  name: { fontSize: 20, lineHeight: 26, letterSpacing: -0.4 },
});
