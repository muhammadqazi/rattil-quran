import { useEffect } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Rect } from 'react-native-svg';

import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

/**
 * Rattil's loading mark: the eight-pointed star (rub el hizb) in the text colour, turning slowly with a
 * gently pulsing centre. Used everywhere instead of the system spinner.
 */
export function Loader({ size = 28, color, style }: { size?: number; color?: string; style?: ViewStyle }) {
  const colors = useTheme();
  const { t } = useT();
  const tint = color ?? colors.accent;
  const reduceMotion = useReducedMotion();
  const spin = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    spin.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.linear }), -1, false);
    pulse.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [pulse, reduceMotion, spin]);

  const starStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 90}deg` }] }));
  const dotStyle = useAnimatedStyle(() => ({
    opacity: 0.45 + pulse.value * 0.55,
    transform: [{ scale: 0.7 + pulse.value * 0.3 }],
  }));

  const s = size;
  const sq = s * 0.62;
  const o = (s - sq) / 2;
  const stroke = Math.max(1.25, s / 18);
  return (
    <View
      style={[{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }, style]}
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}>
      <Animated.View style={[{ position: 'absolute', width: s, height: s }, starStyle]}>
        <Svg width={s} height={s}>
          <Rect x={o} y={o} width={sq} height={sq} stroke={tint} strokeWidth={stroke} fill="none" />
          <Rect
            x={o}
            y={o}
            width={sq}
            height={sq}
            stroke={tint}
            strokeWidth={stroke}
            fill="none"
            transform={`rotate(45 ${s / 2} ${s / 2})`}
          />
        </Svg>
      </Animated.View>
      <Animated.View style={dotStyle}>
        <Svg width={s * 0.24} height={s * 0.24}>
          <Circle cx={s * 0.12} cy={s * 0.12} r={s * 0.12} fill={tint} />
        </Svg>
      </Animated.View>
    </View>
  );
}
