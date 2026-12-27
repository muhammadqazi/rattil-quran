import { Children, createContext, useContext, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { Fonts, Manrope, manropeFor, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

export type ThemedTextProps = TextProps & {
  type?:
    | 'default'
    | 'title'
    | 'small'
    | 'smallBold'
    | 'subtitle'
    | 'link'
    | 'linkPrimary'
    | 'code'
    | 'display'
    | 'heading';
  themeColor?: ThemeColor;
};

/** ﷺ: drawn from Amiri, whose glyph is the standard صلى الله عليه وسلم (the system font's adds وآله). */
const SALAWAT = '\uFDFA';
export const SALAWAT_FONT = 'Salawat';

function withSalawat(children: ReactNode): ReactNode {
  return Children.map(children, (child) =>
    typeof child === 'string' && child.includes(SALAWAT)
      ? // A no-break space keeps ﷺ on the line of the word before it.
        child.replace(/ \uFDFA/g, '\u00A0\uFDFA').split(SALAWAT).flatMap((part, i) =>
          i === 0
            ? [part]
            : [
                <Text key={i} style={styles.salawat}>
                  {SALAWAT}
                </Text>,
                part,
              ],
        )
      : child,
  );
}

/**
 * True inside a region pinned left-to-right in an Arabic or Urdu app (the mushaf reader, the
 * onboarding pager): there an explicit left/right alignment means what it says.
 */
export const LtrRegion = createContext(false);

export function ThemedText({ style, type = 'default', themeColor, children, ...rest }: ThemedTextProps) {
  const theme = useTheme();
  // Arabic and Urdu read from the right; a style that sets its own alignment (centred) still wins.
  const { rtl } = useT();
  const inLtr = useContext(LtrRegion);
  const base = [
    { color: theme[themeColor ?? 'text'] },
    type === 'default' && styles.default,
    type === 'title' && styles.title,
    type === 'small' && styles.small,
    type === 'smallBold' && styles.smallBold,
    type === 'subtitle' && styles.subtitle,
    type === 'link' && styles.link,
    type === 'linkPrimary' && styles.linkPrimary,
    type === 'code' && styles.code,
    type === 'display' && styles.display,
    type === 'heading' && styles.heading,
    rtl && styles.rtl,
    style,
  ];
  // Latin text is set in Manrope, one family per weight; Arabic and Urdu interface text in Cairo,
  // a clean modern Arabic-script face. A style that names its own font (the Quran's, Amiri) keeps it.
  const flat: TextStyle = StyleSheet.flatten(base);
  const script = rtl ? scriptStyle(flat) : latinStyle(flat);
  // In the mirrored layout React Native swaps an explicit left/right alignment; swap it back, so
  // Arabic set 'right' stays on the right and an English translation set 'left' stays on the left.
  const side = !rtl || inLtr ? null : flat.textAlign === 'left' ? { textAlign: 'right' as const } : flat.textAlign === 'right' ? { textAlign: 'left' as const } : null;

  return (
    <Text style={script || side ? [base, script, side] : base} {...rest}>
      {withSalawat(children)}
    </Text>
  );
}

export const ARABIC_UI_FONT = 'Cairo';
export const ARABIC_UI_FONT_BOLD = 'Cairo-Bold';

const UI_FAMILIES = new Set<string>([Fonts.sans, Fonts.serif, Fonts.rounded, ...Object.values(Manrope)]);

/** Families that already fix their weight; a style that names one keeps it. */
const FIXED_FAMILIES: Record<string, number> = { [Manrope.medium]: 500, [Manrope.semibold]: 600, [Manrope.bold]: 700 };

/** The weight a style asks for, by Manrope family or by number. */
function weightOf(flat: TextStyle): number {
  const fixed = flat.fontFamily ? FIXED_FAMILIES[flat.fontFamily] : undefined;
  if (fixed) return fixed;
  if (flat.fontWeight === 'bold') return 700;
  if (flat.fontWeight && flat.fontWeight !== 'normal') return Number(flat.fontWeight) || 400;
  return flat.fontFamily === Fonts.serif ? 300 : 400;
}

/** Manrope cut for the style's weight; the display (`serif`) role is Light unless it asks for 600+. */
function latinStyle(flat: TextStyle) {
  if (flat.fontFamily && !UI_FAMILIES.has(flat.fontFamily)) return null;
  const w = weightOf(flat);
  const weight = flat.fontFamily === Fonts.serif && w < 600 ? 300 : w;
  return { fontFamily: manropeFor(weight), fontWeight: 'normal' as const };
}

function scriptStyle(flat: TextStyle) {
  if (flat.fontFamily && !UI_FAMILIES.has(flat.fontFamily)) return null;
  const size = flat.fontSize ?? 16;
  const bold = weightOf(flat) >= 600;
  return {
    fontFamily: bold ? ARABIC_UI_FONT_BOLD : ARABIC_UI_FONT,
    fontWeight: 'normal' as const,
    // Tracking pulls joined Arabic and Urdu letters apart.
    letterSpacing: 0,
    lineHeight: Math.max(flat.lineHeight ?? 0, Math.round(size * 1.6)),
  };
}

const styles = StyleSheet.create({
  // No textAlign: inside the mirrored (direction: 'rtl') layout, natural alignment already starts
  // at the right, and React Native would swap an explicit 'right' to the left.
  rtl: {
    writingDirection: 'rtl',
  },
  salawat: {
    fontFamily: SALAWAT_FONT,
    fontWeight: 'normal',
    fontStyle: 'normal',
  },
  small: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 400,
  },
  smallBold: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 600,
  },
  default: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: 500,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 48,
    fontWeight: 300,
    lineHeight: 52,
    letterSpacing: -1,
  },
  subtitle: {
    fontFamily: Fonts.serif,
    fontSize: 32,
    lineHeight: 44,
    fontWeight: 300,
    letterSpacing: -0.6,
  },
  link: {
    lineHeight: 30,
    fontSize: 14,
  },
  linkPrimary: {
    lineHeight: 30,
    fontSize: 14,
    fontWeight: 600,
  },
  /** Large light title for screen headers and big numbers. */
  display: {
    fontFamily: Fonts.serif,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: 300,
    letterSpacing: -0.7,
  },
  /** Section and surah titles. */
  heading: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: 400,
    letterSpacing: -0.3,
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: 12,
  },
});
