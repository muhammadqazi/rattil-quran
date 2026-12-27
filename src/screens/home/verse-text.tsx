import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Font from 'expo-font';

import { ThemedText } from '@/components/themed-text';
import { useTheme } from '@/hooks/use-theme';
import { loadPageFont, pageFontFamily } from '@/utils/page-fonts';

/** True once the mushaf fonts of all the given pages are registered. */
export function usePageFonts(pages: readonly number[]): boolean {
  const key = [...new Set(pages)].join(',');
  const [ready, setReady] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const list = key ? key.split(',').map(Number) : [];
    Promise.all(list.map((p) => loadPageFont(p))).then(
      () => live && setReady(key),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [key]);
  return ready === key || [...new Set(pages)].every((p) => Font.isLoaded(pageFontFamily(p)));
}

/**
 * A verse in the mushaf's own glyphs (the same drawing as the printed page), centred and
 * wrapping right to left. Until the page font is on the phone it shows the plain Uthmani text.
 */
export function VerseText({
  glyphs,
  text,
  fontSize = 26,
  lineHeight = 54,
  align = 'center',
  accessibilityLabel,
}: {
  glyphs: readonly { page: number; code: string }[];
  /** Plain Uthmani text, shown until the glyph font is ready. */
  text: string;
  fontSize?: number;
  lineHeight?: number;
  align?: 'center' | 'right';
  accessibilityLabel?: string;
}) {
  const colors = useTheme();
  const ready = usePageFonts(glyphs.map((g) => g.page));
  if (!ready || glyphs.length === 0) {
    return (
      <ThemedText
        accessibilityLabel={accessibilityLabel}
        style={[styles.plain, { fontSize: fontSize * 0.9, lineHeight, color: colors.pageText, textAlign: align }]}>
        {text}
      </ThemedText>
    );
  }
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel ?? text}
      style={[styles.glyphs, { columnGap: fontSize * 0.22, justifyContent: align === 'center' ? 'center' : 'flex-start' }]}>
      {glyphs.map((g, i) => (
        <ThemedText key={i} style={{ fontFamily: pageFontFamily(g.page), fontSize, lineHeight, color: colors.pageText }}>
          {g.code}
        </ThemedText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Glyphs are laid out in reading order, right to left, whatever the app's direction.
  glyphs: { direction: 'ltr', flexDirection: 'row-reverse', flexWrap: 'wrap' },
  plain: { writingDirection: 'rtl' },
});
