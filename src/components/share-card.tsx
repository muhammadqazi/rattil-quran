import * as Sharing from 'expo-sharing';
import { forwardRef, useCallback, useRef, useState } from 'react';
import { PixelRatio, Platform, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { Colors, Manrope, ReaderTones, Spacing, type ReaderTone } from '@/constants/theme';
import { t } from '@/i18n';
import { pageFontFamily } from '@/utils/page-fonts';
import { readerTone } from '@/utils/reader-prefs';

/** Card size in points: a phone screen (9:16), captured at 1080 wide. */
const CARD_WIDTH = 360;
const CARD_HEIGHT = 640;
const IMAGE_WIDTH = 1080;
/** view-shot takes the output size in points on iOS (it renders at screen scale) and in pixels on Android. */
const CAPTURE_SCALE = Platform.OS === 'ios' ? 1 / PixelRatio.get() : 1;

/** The night palette, warmed to candle-light when the reader uses the sepia tone. */
const paletteFor = (tone: ReaderTone) => (tone === 'sepia' ? { ...Colors.dark, ...ReaderTones.sepia.dark } : Colors.dark);

export type ShareCardContent = {
  /** Mushaf glyphs, for a verse: drawn in the same page fonts as the reader. */
  glyphs?: { page: number; code: string }[];
  /** Plain Arabic text, for athkar and hadith. */
  arabic?: string | null;
  translation: string;
  /** Source line under the meaning, e.g. "Ash-Sharh 94:6". */
  reference: string;
};

/** Smaller type for longer texts, so most fit on one screen; anything longer grows the card instead. */
const tier = (length: number, steps: [number, number][], last: number) =>
  steps.find(([max]) => length <= max)?.[1] ?? last;

const glyphSize = (count: number) => tier(count, [[8, 34], [25, 28], [60, 22], [140, 18]], 15);
const arabicSize = (chars: number) => tier(chars, [[40, 32], [120, 26], [300, 21], [700, 17]], 14);
const translationSize = (chars: number) => tier(chars, [[120, 20], [300, 17], [700, 15]], 13);

/**
 * A share image: the Arabic, its meaning and the source, centred on a phone-shaped card in the
 * night palette (sepia when the reader uses it). Rendered off-screen and captured.
 */
export const ShareCard = forwardRef<
  View,
  ShareCardContent & { tone?: ReaderTone; onLayout?: (e: LayoutChangeEvent) => void }
>(function ShareCard({ glyphs, arabic, translation, reference, tone = 'default', onLayout }, ref) {
  const palette = paletteFor(tone);
  const tSize = translationSize(translation.length);
  let arabicBlock = null;
  if (glyphs?.length) {
    const size = glyphSize(glyphs.length);
    arabicBlock = (
      <View style={styles.glyphs}>
        {glyphs.map((g, i) => (
          <Text
            key={i}
            style={{ color: palette.pageText, fontFamily: pageFontFamily(g.page), fontSize: size, lineHeight: size * 1.9 }}>
            {g.code}
          </Text>
        ))}
      </View>
    );
  } else if (arabic) {
    const size = arabicSize(arabic.length);
    arabicBlock = (
      <Text style={[styles.arabicText, { color: palette.pageText, fontSize: size, lineHeight: size * 1.9 }]}>{arabic}</Text>
    );
  }

  return (
    <View ref={ref} collapsable={false} style={[styles.card, { backgroundColor: palette.page }]} onLayout={onLayout}>
      {arabicBlock}
      <Text style={[styles.translation, { color: palette.translationText, fontSize: tSize, lineHeight: tSize * 1.45 }]}>
        {translation}
      </Text>
      <Text style={[styles.reference, { color: palette.textSecondary }]}>{reference}</Text>
    </View>
  );
});

/**
 * Share content as an image. Mount `host` once on the screen (outside any list); `share` renders
 * the card off-screen, captures it once it's laid out and opens the share sheet.
 */
export function useShareImage() {
  const [content, setContent] = useState<ShareCardContent | null>(null);
  const tone = readerTone.useValue();
  const card = useRef<View>(null);
  const busy = useRef(false);
  const captured = useRef(false);

  const share = useCallback((next: ShareCardContent) => {
    if (busy.current) return;
    busy.current = true;
    captured.current = false;
    setContent(next);
  }, []);

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    if (captured.current) return;
    captured.current = true;
    const { width, height } = e.nativeEvent.layout;
    // One frame for the text to draw before the snapshot.
    requestAnimationFrame(async () => {
      try {
        const uri = await captureRef(card, {
          format: 'png',
          quality: 1,
          result: 'tmpfile',
          width: IMAGE_WIDTH * CAPTURE_SCALE,
          height: ((IMAGE_WIDTH * height) / width) * CAPTURE_SCALE,
        });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('common.share') });
      } catch (err) {
        console.warn('Share image failed', err);
      } finally {
        busy.current = false;
        setContent(null);
      }
    });
  }, []);

  const host = content ? (
    <View style={styles.offscreen} pointerEvents="none">
      <ShareCard ref={card} {...content} tone={tone} onLayout={onLayout} />
    </View>
  ) : null;

  return { share, host, sharing: content !== null };
}

const styles = StyleSheet.create({
  offscreen: {
    position: 'absolute',
    left: -10000,
    top: 0,
  },
  card: {
    width: CARD_WIDTH,
    minHeight: CARD_HEIGHT,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.six,
    justifyContent: 'center',
    alignItems: 'center',
  },
  glyphs: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  arabicText: {
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  translation: {
    marginTop: Spacing.four,
    fontFamily: Manrope.regular,
    textAlign: 'center',
  },
  reference: {
    marginTop: Spacing.four,
    fontFamily: Manrope.semibold,
    fontSize: 13,
    letterSpacing: 2,
    textTransform: 'uppercase',
    textAlign: 'center',
  },
});
