import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import type { TranslatedVerse } from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { scaled, TRANSLATION_SIZES, useReadingScale, type TranslationSize } from '@/utils/reader-prefs';

/**
 * The meanings of the verses on a page, set below the Arabic as one compact paragraph with
 * bold inline verse numbers, like the translation in a printed bilingual mushaf.
 */
export function TranslationBlock({
  verses,
  size = 'medium',
  rtl,
}: {
  verses: TranslatedVerse[];
  size?: TranslationSize;
  /** Right-to-left translations (Urdu, Persian). */
  rtl?: boolean;
}) {
  const colors = useTheme();
  const scale = useReadingScale();
  if (!verses.length) return null;
  const metrics = scaled(TRANSLATION_SIZES[size], scale);
  const text = [
    styles.paragraph,
    metrics,
    { color: colors.translationText },
    rtl && styles.rtl,
  ];

  return (
    <ThemedText style={text}>
      {verses.map((verse, i) => (
        <ThemedText key={verse.k} style={text}>
          {i > 0 ? ' ' : ''}
          <ThemedText style={[styles.number, { fontSize: metrics.fontSize, color: colors.pageText }]}>
            {verse.n}.
          </ThemedText>{' '}
          {verse.t}
        </ThemedText>
      ))}
    </ThemedText>
  );
}

const styles = StyleSheet.create({
  paragraph: {
    fontFamily: Fonts.sans,
    fontWeight: 400,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  rtl: {
    fontFamily: undefined,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  number: {
    fontFamily: Fonts.sans,
    fontWeight: 600,
  },
});
