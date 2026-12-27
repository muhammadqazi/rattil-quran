import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { AyahStrokes, AyahViewBox } from '@/constants/ayah';
import { LogoStrokes, LogoViewBox } from '@/constants/logo';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export const LOGO_WIDTH = 190;
const LOGO_HEIGHT = (LOGO_WIDTH * LogoViewBox.height) / LogoViewBox.width;
const AYAH_WIDTH = 236;
const AYAH_HEIGHT = (AYAH_WIDTH * AyahViewBox.height) / AyahViewBox.width;
const GAP = 18;
const CAPTION_GAP = 6;
const CAPTION_LINE = 18;

/** Height of the whole mark (logo, verse, translation), so screens can line it up exactly. */
export const BRAND_MARK_HEIGHT = LOGO_HEIGHT + GAP + AYAH_HEIGHT + CAPTION_GAP + CAPTION_LINE;

type Stroke = { d: string; length: number };

/** Each stroke gets a slice of the writing timeline proportional to its length, right to left. */
function windows(strokes: readonly Stroke[]) {
  const total = strokes.reduce((sum, s) => sum + s.length, 0);
  return strokes.reduce<{ start: number; end: number }[]>((acc, s) => {
    const start = acc.length ? acc[acc.length - 1].end : 0;
    acc.push({ start, end: start + s.length / total });
    return acc;
  }, []);
}
const LOGO_WINDOWS = windows(LogoStrokes);
const AYAH_WINDOWS = windows(AyahStrokes);

export type BrandMarkProgress = {
  /** 0 → 1: the word رتّل being written. */
  logoWrite: SharedValue<number>;
  logoFill: SharedValue<number>;
  /** 0 → 1: the verse being written beneath it. */
  ayahWrite: SharedValue<number>;
  ayahFill: SharedValue<number>;
  /** 0 → 1: the translation fading in. */
  caption: SharedValue<number>;
};

/**
 * The brand mark: رتّل in the text colour, the verse it comes from (وَرَتِّلِ ٱلْقُرْءَانَ تَرْتِيلًا, 73:4)
 * written beneath it, and a quiet translation. With `progress` each part is written stroke by
 * stroke (the splash); without it, it's drawn complete (the welcome screen it hands over to).
 */
export function BrandMark({ progress }: { progress?: BrandMarkProgress }) {
  const colors = useTheme();
  // The verse's meaning in the reader's language, from that language's translation (none in Arabic).
  const { t, rtl } = useT();
  const captionStyle = useAnimatedStyle(() => {
    const p = progress ? progress.caption.value : 1;
    return { opacity: p * 0.9, transform: [{ translateY: (1 - p) * 6 }] };
  });
  return (
    <View style={styles.root} accessible accessibilityLabel={`رتّل. ${t('common.brand.caption')}`}>
      <Svg width={LOGO_WIDTH} height={LOGO_HEIGHT} viewBox={`0 0 ${LogoViewBox.width} ${LogoViewBox.height}`}>
        {LogoStrokes.map((s, i) => (
          <WrittenStroke
            key={i}
            stroke={s}
            window={LOGO_WINDOWS[i]}
            write={progress?.logoWrite}
            fill={progress?.logoFill}
            width={9}
            color={colors.splashLogo}
          />
        ))}
      </Svg>
      <Svg style={styles.ayah} width={AYAH_WIDTH} height={AYAH_HEIGHT} viewBox={`0 0 ${AyahViewBox.width} ${AyahViewBox.height}`}>
        {AyahStrokes.map((s, i) => (
          <WrittenStroke
            key={i}
            stroke={s}
            window={AYAH_WINDOWS[i]}
            write={progress?.ayahWrite}
            fill={progress?.ayahFill}
            width={14}
            color={colors.splashLogo}
          />
        ))}
      </Svg>
      <Animated.View style={[styles.caption, captionStyle]}>
        <ThemedText style={[styles.captionText, { color: colors.textSecondary }, rtl && styles.captionRtl]}>
          {t('common.brand.caption')}
        </ThemedText>
      </Animated.View>
    </View>
  );
}

function WrittenStroke({
  stroke,
  window,
  write,
  fill,
  width,
  color,
}: {
  stroke: Stroke;
  window: { start: number; end: number };
  write?: SharedValue<number>;
  fill?: SharedValue<number>;
  width: number;
  color: string;
}) {
  const animatedProps = useAnimatedProps(() => {
    const w = write ? write.value : 1;
    const local = Math.min(Math.max((w - window.start) / Math.max(window.end - window.start, 0.0001), 0), 1);
    return { strokeDashoffset: stroke.length * (1 - local), fillOpacity: fill ? fill.value : 1 };
  });
  return (
    <AnimatedPath
      d={stroke.d}
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={[stroke.length, stroke.length]}
      fill={color}
      animatedProps={animatedProps}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    height: BRAND_MARK_HEIGHT,
  },
  ayah: {
    marginTop: GAP,
  },
  caption: {
    marginTop: CAPTION_GAP,
    height: CAPTION_LINE,
    justifyContent: 'center',
  },
  captionText: {
    fontFamily: Fonts.sans,
    fontSize: 13,
    lineHeight: CAPTION_LINE,
    textAlign: 'center',
    writingDirection: 'ltr',
  },
  captionRtl: {
    writingDirection: 'rtl',
  },
});
