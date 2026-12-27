import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/**
 * The eight-pointed star drawing itself, then glowing with rings and sparks: the close of
 * the welcome tour, and the khatm celebration.
 */

const BLOOM = 168;
const SQUARE = BLOOM * 0.52;
const SQUARE_LEN = SQUARE * 4;

export function StarBloom({ active }: { active: boolean }) {
  const colors = useTheme();
  const reduceMotion = useReducedMotion();
  const draw = useSharedValue(reduceMotion ? 1 : 0);
  const glow = useSharedValue(reduceMotion ? 1 : 0);
  const spin = useSharedValue(0);

  useEffect(() => {
    if (!active || reduceMotion) return;
    draw.value = 0;
    glow.value = 0;
    draw.value = withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.cubic) });
    glow.value = withDelay(1000, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
    spin.value = withDelay(
      1200,
      withRepeat(withTiming(1, { duration: 24000, easing: Easing.linear }), -1, false),
    );
  }, [active, draw, glow, reduceMotion, spin]);

  const dash = useAnimatedProps(() => ({
    strokeDashoffset: SQUARE_LEN * (1 - draw.value),
    fillOpacity: interpolate(glow.value, [0, 1], [0, 0.16]),
  }));
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const coreStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ rotate: '45deg' }, { scale: interpolate(glow.value, [0, 1], [0.3, 1]) }],
  }));

  const o = (BLOOM - SQUARE) / 2;
  return (
    <View style={styles.bloom}>
      {[0, 1].map((i) => (
        <BloomRing key={i} glow={glow} delay={i * 0.35} />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <Spark key={i} glow={glow} angle={(i * Math.PI) / 4} />
      ))}
      <Animated.View style={[StyleSheet.absoluteFill, spinStyle]}>
        <Svg width={BLOOM} height={BLOOM}>
          <G>
            <AnimatedPath
              d={`M${o} ${o}h${SQUARE}v${SQUARE}h${-SQUARE}Z`}
              stroke={colors.accent}
              strokeWidth={2}
              strokeLinejoin="round"
              fill={colors.accent}
              strokeDasharray={[SQUARE_LEN, SQUARE_LEN]}
              animatedProps={dash}
            />
            <AnimatedPath
              d={`M${o} ${o}h${SQUARE}v${SQUARE}h${-SQUARE}Z`}
              transform={`rotate(45 ${BLOOM / 2} ${BLOOM / 2})`}
              stroke={colors.accent}
              strokeWidth={2}
              strokeLinejoin="round"
              fill={colors.accent}
              strokeDasharray={[SQUARE_LEN, SQUARE_LEN]}
              animatedProps={dash}
            />
            <Circle
              cx={BLOOM / 2}
              cy={BLOOM / 2}
              r={SQUARE * 0.36}
              stroke={colors.accent}
              strokeOpacity={0.6}
              strokeWidth={1}
              fill="none"
            />
          </G>
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.bloomCore, { backgroundColor: colors.accent }, coreStyle]} />
    </View>
  );
}

function BloomRing({ glow, delay }: { glow: SharedValue<number>; delay: number }) {
  const colors = useTheme();
  const style = useAnimatedStyle(() => {
    const p = Math.min(Math.max((glow.value - delay) / (1 - delay), 0), 1);
    return { opacity: p > 0 ? (1 - p) * 0.6 : 0, transform: [{ scale: 0.6 + p * 0.9 }] };
  });
  return <Animated.View style={[styles.bloomRing, { borderColor: colors.accent }, style]} />;
}

function Spark({ glow, angle }: { glow: SharedValue<number>; angle: number }) {
  const colors = useTheme();
  const style = useAnimatedStyle(() => {
    const d = interpolate(glow.value, [0, 1], [BLOOM * 0.25, BLOOM * 0.62]);
    return {
      opacity: interpolate(glow.value, [0, 0.3, 1], [0, 1, 0.5]),
      transform: [{ translateX: Math.cos(angle) * d }, { translateY: Math.sin(angle) * d }],
    };
  });
  return <Animated.View style={[styles.spark, { backgroundColor: colors.accent }, style]} />;
}

const styles = StyleSheet.create({
  bloom: {
    width: BLOOM,
    height: BLOOM,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bloomRing: {
    position: 'absolute',
    width: BLOOM,
    height: BLOOM,
    borderRadius: BLOOM / 2,
    borderWidth: 1,
  },
  bloomCore: {
    width: 12,
    height: 12,
  },
  spark: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
  },
});
