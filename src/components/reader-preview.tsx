import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { ReaderTones, Spacing } from '@/constants/theme';
import { getBasmalaCodes } from '@/data/quran-db';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ReaderToneProvider, useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { ReaderPage } from '@/screens/reader';
import { usePageFont } from '@/utils/page-fonts';
import { readerTone, type ReadingMode, type TranslationLayout } from '@/utils/reader-prefs';

/** The real reader screen drawn inside the preview, before it's scaled down. */
const SCREEN = { width: 390, height: 640 };

const noop = () => {};

/**
 * A miniature of the actual reader on Al-Fatiha in a given style: the real mushaf page,
 * fonts and translation, scaled down into a phone-like frame. Shows `fallback` until page
 * 1's font is on the phone.
 */
export function ReaderPreview({
  mode,
  layout,
  width,
  fallback,
  label,
  page = 1,
}: {
  /** The mushaf page to show (Al-Fatiha by default). */
  page?: number;
  mode: ReadingMode;
  layout?: TranslationLayout;
  /** Width of the screen inside the frame. */
  width: number;
  fallback: ReactNode;
  label: string;
}) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { rtl } = useT();
  const scheme = useColorScheme();
  const font = usePageFont(page);
  const tone = readerTone.useValue();
  const toned = tone === 'default' ? null : ReaderTones[tone][scheme];
  const basmala = useMemo(() => getBasmalaCodes(db), [db]);
  const scale = width / SCREEN.width;
  const height = SCREEN.height * scale;
  const pad = Math.max(3, Math.round(width * 0.03));
  const radius = Math.round(width * 0.13);

  return (
    <View
      style={[
        styles.frame,
        { padding: pad, borderRadius: radius + pad, borderColor: colors.border, backgroundColor: toned?.page ?? colors.page },
      ]}
      accessible
      accessibilityLabel={label}>
      <View style={{ width, height, overflow: 'hidden', borderRadius: radius }} pointerEvents="none">
        {font.state === 'ready' ? (
          <Animated.View
            key={`${page}-${mode}-${layout ?? ''}`}
            entering={FadeIn.duration(350)}
            exiting={FadeOut.duration(150)}
            style={[
              styles.screen,
              // Scale about the leading top corner (the mirrored layout lines the screen up on the right).
              { backgroundColor: toned?.page ?? colors.page, transform: [{ scale }], transformOrigin: rtl ? 'top right' : 'top left' },
            ]}>
            <ReaderToneProvider tone={tone}>
            <ReaderPage
              page={page}
              basmala={basmala}
              highlight={null}
              onVerseLongPress={noop}
              topInset={Spacing.four}
              bottomInset={Spacing.three}
              onTap={noop}
              mode={mode}
              layout={layout}
            />
            </ReaderToneProvider>
          </Animated.View>
        ) : (
          <View style={styles.fallback}>{fallback}</View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: 1,
  },
  screen: {
    width: SCREEN.width,
    height: SCREEN.height,
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
