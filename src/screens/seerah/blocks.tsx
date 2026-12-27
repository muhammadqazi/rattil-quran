import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { Pressable, StyleSheet, View } from 'react-native';

import type { HadithRef, VerseRange } from '@/books/seerah';
import { verseKeys } from '@/books/seerah';
import { ThemedText } from '@/components/themed-text';
import { Panel } from '@/components/tool-layout';
import { Radius, Spacing } from '@/constants/theme';
import { getVersePage } from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { useVerseDetail } from '@/hooks/use-translation';
import { toArabicDigits } from '@/utils/arabic-digits';
import { pageFontFamily, readyPage, usePageFont } from '@/utils/page-fonts';

/** Opens the mushaf at a verse. */
export function openVerse(db: SQLiteDatabase, key: string) {
  const page = getVersePage(db, key);
  readyPage(page).then(() => router.push({ pathname: '/reader', params: { page: String(page), verse: key } }));
}

/** Verses quoted in an episode: the mushaf's own script, the reader's chosen translation beneath. */
export function VerseBlock({ range }: { range: VerseRange }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const keys = verseKeys(range);
  return (
    <Pressable
      onPress={() => openVerse(db, range.from)}
      accessibilityRole="button"
      accessibilityHint="Opens these verses in the mushaf"
      style={({ pressed }) => pressed && { opacity: 0.7 }}>
      <Panel style={styles.panel}>
        {keys.map((key) => (
          <VerseLine key={key} verseKey={key} />
        ))}
        <View style={styles.footer}>
          <MaterialCommunityIcons name="book-open-page-variant-outline" size={16} color={colors.textSecondary} />
          <ThemedText type="small" themeColor="textSecondary" style={styles.medium}>
            Quran {range.label}
          </ThemedText>
        </View>
      </Panel>
    </Pressable>
  );
}

function VerseLine({ verseKey }: { verseKey: string }) {
  const colors = useTheme();
  const verse = useVerseDetail(verseKey);
  const firstPage = verse.glyphs[0]?.page ?? verse.page;
  const lastPage = verse.glyphs[verse.glyphs.length - 1]?.page ?? verse.page;
  const first = usePageFont(firstPage);
  const last = usePageFont(lastPage);
  const fontsReady = first.state === 'ready' && last.state === 'ready';

  return (
    <View style={styles.verse}>
      {fontsReady ? (
        <View style={styles.glyphs} accessible accessibilityLabel={verse.text} accessibilityLanguage="ar">
          {verse.glyphs.map((g, i) => (
            <ThemedText key={i} style={[styles.glyph, { fontFamily: pageFontFamily(g.page), color: colors.pageText }]}>
              {g.code}
            </ThemedText>
          ))}
        </View>
      ) : (
        // Until the page's font is on the device, the plain Uthmani text stands in.
        <ThemedText style={[styles.plainArabic, { color: colors.pageText }]}>
          {verse.text} ﴿{toArabicDigits(verse.ayah)}﴾
        </ThemedText>
      )}
      <ThemedText style={[styles.translation, { color: colors.translationText }]}>
        {verse.translation} <ThemedText style={[styles.translation, { color: colors.textSecondary }]}>({verse.ayah})</ThemedText>
      </ThemedText>
    </View>
  );
}

/**
 * A hadith an episode rests on: the Arabic exactly as narrated, its meaning in our own words
 * (labelled as such), and the reference with a way to read it in full.
 */
export function HadithCard({ hadith, meaning }: { hadith: HadithRef; meaning: string }) {
  const colors = useTheme();
  const reference = `${hadith.name} ${hadith.cite}`;
  return (
    <Panel style={styles.panel}>
      <ThemedText style={[styles.hadithAr, { color: colors.pageText }]}>«{hadith.arabic}»</ThemedText>
      <View style={styles.meaning}>
        <ThemedText type="small" themeColor="textSecondary">
          Meaning, in our words
        </ThemedText>
        <ThemedText style={[styles.translation, { color: colors.translationText }]}>{meaning}</ThemedText>
      </View>
      <View style={[styles.hadithFooter, { borderTopColor: colors.border }]}>
        <View style={[styles.grade, { borderColor: colors.border }]}>
          <ThemedText style={styles.gradeText}>{hadith.grade}</ThemedText>
        </View>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          {reference}
        </ThemedText>
        {hadith.book ? (
          <Pressable
            onPress={() =>
              router.push({ pathname: '/hadith/[key]/[book]', params: { key: hadith.collection, book: String(hadith.book), hadith: String(hadith.index) } })
            }
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={`Read ${reference} in full`}>
            <ThemedText type="small" themeColor="textSecondary">
              Read in full ›
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </Panel>
  );
}

/**
 * A report from the classical books of Seerah whose chain isn't authenticated (by the standard
 * of Bukhari and Muslim used for everything else). It's set apart
 * from the hadith cards (no fill, a quiet label) and always carries its grading.
 */
export function ReportCard({ report }: { report: { book: string; arabic: string; meaning: string; grading: string } }) {
  const colors = useTheme();
  return (
    <View style={[styles.report, { borderColor: colors.border }]}>
      <View style={styles.reportLabel}>
        <MaterialCommunityIcons name="book-outline" size={15} color={colors.textSecondary} />
        <ThemedText type="small" themeColor="textSecondary">
          From the books of Seerah · chain not authenticated
        </ThemedText>
      </View>
      <ThemedText style={[styles.hadithAr, { color: colors.pageText }]}>«{report.arabic}»</ThemedText>
      <ThemedText style={[styles.translation, { color: colors.translationText }]}>{report.meaning}</ThemedText>
      <View style={[styles.hadithFooter, { borderTopColor: colors.border }]}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          {report.book}. {report.grading}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  report: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  reportLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  flex: {
    flex: 1,
  },
  panel: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  verse: {
    gap: Spacing.two,
  },
  glyphs: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: 4,
  },
  glyph: {
    fontSize: 24,
    lineHeight: 46,
  },
  plainArabic: {
    fontSize: 22,
    lineHeight: 42,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  translation: {
    fontSize: 15,
    lineHeight: 24,
    fontWeight: 400,
  },
  medium: {
    fontWeight: 500,
  },
  grade: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: 2,
  },
  gradeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 500,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  hadithAr: {
    fontSize: 20,
    lineHeight: 38,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  meaning: {
    gap: Spacing.one,
  },
  hadithFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
});
