import { useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { recitedWord } from '@/audio/player';
import { ThemedText } from '@/components/themed-text';
import type { MushafPageData, PageLine, Surah, SurahHeaderArt } from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { toArabicDigits } from '@/utils/arabic-digits';
import { pageFontFamily } from '@/utils/page-fonts';

/** Vertical room a surah header takes beyond its drawing. */
const HEADER_MARGIN = 6;
/** Height of a header relative to the page width (the frame is ~8.3 times wider than tall). */
const HEADER_RATIO = 980 / 8116;

/**
 * Madinah-mushaf lines drawn with the King Fahd Complex (KFGQPC) V2 per-page font,
 * so line breaks, word shapes and verse markers match the printed mushaf exactly.
 * `lines` defaults to the whole page; `fitHeight` tightens the line spacing (and, if it
 * must, the size) so the lines fit that height without scrolling.
 * `basmala` is verse 1:1's glyph codes, drawn with page 1's font.
 * Long-pressing a word selects its verse; `highlight` tints that verse's words.
 */
export function MushafPage({
  data,
  basmala,
  lines = data.lines,
  fitHeight,
  highlight,
  selectedWord,
  onVerseLongPress,
  onPress,
  onWordPress,
  followWord,
}: {
  data: MushafPageData;
  basmala: string;
  lines?: PageLine[];
  fitHeight?: number;
  highlight?: string | null;
  onVerseLongPress?: (verseKey: string) => void;
  /** The word whose meaning is showing, as `verse#position`. */
  selectedWord?: string | null;
  /** A plain tap on the page (words that take long-presses would otherwise swallow it). */
  onPress?: () => void;
  /** A tap on a word (not a verse marker); falls back to `onPress` when not given. */
  onWordPress?: (verseKey: string, position: number, page: number) => void;
  /** Light up the word being recited, word by word. */
  followWord?: boolean;
}) {
  const colors = useTheme();
  const recited = useRecitedWord(data, followWord);
  const [width, setWidth] = useState(0);

  // KFGQPC V2 page fonts are drawn so a full line fills the page at ~1/16 of its width;
  // the first two pages are set centred with shorter lines.
  const centred = data.page <= 2;
  let fontSize = width / (centred ? 13.5 : 16.2);
  let lineHeight = fontSize * 1.85;
  if (fitHeight) {
    const headers = lines.filter((l) => l.type === 'surah').length;
    const rows = lines.length - headers;
    const room = fitHeight - headers * (width * HEADER_RATIO + HEADER_MARGIN * 2);
    if (rows > 0 && room / rows < lineHeight) {
      lineHeight = room / rows;
      fontSize = Math.min(fontSize, lineHeight / 1.55);
    }
  }

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const renderLine = (line: PageLine) => {
    if (line.type === 'surah') {
      const surah = data.surahs[line.surah];
      const art = data.headers[line.surah];
      return surah && art ? <SurahHeader key={line.line} surah={surah} art={art} width={width} /> : null;
    }
    if (line.type === 'basmala') {
      const size = (width / 13.5) * 0.92;
      return (
        <View key={line.line} style={[styles.basmala, { height: lineHeight }]}>
          <ThemedText
            accessibilityLabel="Bismillah ir-Rahman ir-Rahim"
            style={{ fontFamily: pageFontFamily(1), fontSize: size, lineHeight: size * 1.7, color: colors.pageText }}>
            {basmala}
          </ThemedText>
        </View>
      );
    }
    return (
      <View
        key={line.line}
        style={[styles.line, { height: lineHeight }, centred ? styles.centred : styles.justified]}>
        {line.words.map((word, i) => {
          const isRecited = recited === `${word.k}#${word.p}`;
          return (
          <ThemedText
            key={`${word.k}-${i}`}
            onLongPress={onVerseLongPress ? () => onVerseLongPress(word.k) : undefined}
            onPress={!word.e && onWordPress ? () => onWordPress(word.k, word.p, data.page) : onPress}
            suppressHighlighting
            style={{
              fontFamily: pageFontFamily(data.page),
              fontSize,
              lineHeight,
              color: word.e ? colors.verseMarker : isRecited ? colors.wordHighlight : colors.pageText,
              // The recited word is underlined: in black and white its colour alone can't mark it.
              textDecorationLine: isRecited ? 'underline' : 'none',
              backgroundColor:
                word.k === highlight
                  ? colors.verseHighlight
                  : selectedWord === `${word.k}#${word.p}`
                    ? colors.verseHighlight
                    : undefined,
            }}>
            {word.c}
          </ThemedText>
          );
        })}
      </View>
    );
  };

  return (
    <View style={styles.page} onLayout={onLayout}>
      {width ? lines.map(renderLine) : null}
    </View>
  );
}

/**
 * The recited word as `verse#position`, but only when it's on this page, so other pages in
 * the pager don't re-render as the recitation moves word to word.
 */
function useRecitedWord(data: MushafPageData, enabled?: boolean) {
  const keys = useMemo(() => {
    const set = new Set<string>();
    for (const l of data.lines) if (l.type === 'text') for (const w of l.words) set.add(w.k);
    return set;
  }, [data]);
  return recitedWord.useSelect((w) => (enabled && w && keys.has(w.key) ? `${w.key}#${w.position}` : null));
}

/** The decorative frame is drawn as a fine outline (in font units), never a solid band. */
const FRAME_STROKE = 14;
const FRAME_OPACITY = 0.85;

/** Font for the side details; matches the calligraphic feel of the header. */
export const HEADER_DETAIL_FONT = 'ArefRuqaa-Bold';
export const HEADER_DETAIL_SOURCE = require('@/assets/fonts/ArefRuqaa-Bold.ttf');

/**
 * Surah header from the printed Madinah mushaf (King Fahd Complex frame + official calligraphy).
 * The frame is drawn as fine line work in the page's ink; like a printed mushaf, the panel carries the surah's
 * revelation place on the right and its verse count on the left.
 */
export function SurahHeader({ surah, art, width }: { surah: Surah; art: SurahHeaderArt; width: number }) {
  const colors = useTheme();
  const { t } = useT();
  const [x, y, w, h] = art.viewBox;
  const height = (width * h) / w;
  const detailSize = width * 0.034;
  const detail = {
    fontFamily: HEADER_DETAIL_FONT,
    fontSize: detailSize,
    lineHeight: detailSize * 1.6,
    color: colors.pageText,
  };

  return (
    <View
      style={[styles.header, { height }]}
      accessible
      accessibilityRole="header"
      accessibilityLabel={t('reader.surahHeaderLabel', {
        name: surah.name,
        place: t(surah.revelation === 'makkah' ? 'reader.meccan' : 'reader.medinan'),
        verses: surah.verses,
      })}>
      <Svg width={width} height={height} viewBox={`${x} ${y} ${w} ${h}`}>
        <Path
          d={art.frame}
          fill="none"
          stroke={colors.pageText}
          strokeOpacity={FRAME_OPACITY}
          strokeWidth={FRAME_STROKE}
          strokeLinejoin="round"
        />
        <Path d={art.name} fill={colors.pageText} />
      </Svg>
      <View style={[styles.headerSides, { paddingHorizontal: width * 0.13 }]} pointerEvents="none">
        <ThemedText style={detail}>آياتها {toArabicDigits(surah.verses)}</ThemedText>
        <ThemedText style={detail}>{surah.revelation === 'makkah' ? 'مكية' : 'مدنية'}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The printed page keeps its own geometry in every language.
  page: {
    direction: 'ltr',
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  line: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
  },
  centred: {
    justifyContent: 'center',
    gap: 6,
  },
  justified: {
    justifyContent: 'space-between',
  },
  basmala: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    direction: 'ltr',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: HEADER_MARGIN,
  },
  headerSides: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
