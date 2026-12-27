import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Manrope, Radius, Spacing } from '@/constants/theme';
import { parseVerseRef, searchVerses, type SearchHit } from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { hasArabic, normalizeArabic } from '@/utils/arabic-normalize';
import { readyPage } from '@/utils/page-fonts';
import { goBack } from '@/utils/navigation';

const MIN_QUERY = 2;
const LIMIT = 200;

/** Opens the reader on a verse's page with the verse highlighted. */
function openVerse(page: number, verse: string) {
  readyPage(page).then(() => router.dismissTo({ pathname: '/reader', params: { page: String(page), verse } }));
}

/**
 * Search the whole Quran: Arabic with or without diacritics (matched against the standard
 * spelling), English against the translation, or a reference such as 2:255.
 */
export function SearchScreen({ initialQuery = '' }: { initialQuery?: string }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState(initialQuery);
  const query = useDeferredValue(text);

  const { hits, ref, arabic } = useMemo(() => {
    const ref = parseVerseRef(db, query);
    const arabic = hasArabic(query);
    const q = arabic ? normalizeArabic(query) : query.trim();
    const hits = q.length >= MIN_QUERY && !ref ? searchVerses(db, q, arabic, LIMIT) : [];
    return { hits, ref, arabic };
  }, [db, query]);

  const tooShort = query.trim().length > 0 && query.trim().length < MIN_QUERY && !ref;

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: Spacing.three }]}>
      <View style={styles.bar}>
        <View style={[styles.field, { borderColor: colors.border }]}>
          <Icon name="search" size={18} color={colors.textSecondary} />
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="while-editing"
            placeholder={t('reader.search.placeholder')}
            placeholderTextColor={colors.textSecondary}
            style={[styles.input, { color: colors.text }]}
            accessibilityLabel={t('reader.search.label')}
          />
        </View>
        <Pressable onPress={() => goBack()} hitSlop={8} accessibilityRole="button">
          <ThemedText>{t('reader.cancel')}</ThemedText>
        </Pressable>
      </View>

      <FlatList
        showsVerticalScrollIndicator={false}
        data={hits}
        keyExtractor={(h) => h.key}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing.four }]}
        ListHeaderComponent={
          ref ? (
            <Pressable
              onPress={() => openVerse(ref.page, ref.key)}
              style={[styles.refRow, { borderColor: colors.border }]}
              accessibilityRole="button">
              <Icon name="forward" size={20} color={colors.text} />
              <ThemedText>{t('reader.search.goTo', { key: ref.key, page: ref.page })}</ThemedText>
            </Pressable>
          ) : hits.length ? (
            <ThemedText type="small" themeColor="textSecondary" style={styles.count}>
              {hits.length === LIMIT
                ? t('reader.search.first', { n: LIMIT })
                : t(hits.length === 1 ? 'reader.search.count.one' : 'reader.search.count.other', { n: hits.length })}
            </ThemedText>
          ) : null
        }
        ListEmptyComponent={
          ref ? null : (
            <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
              {tooShort
                ? t('reader.search.keepTyping')
                : query.trim()
                  ? t('reader.search.none')
                  : t('reader.search.hint')}
            </ThemedText>
          )
        }
        renderItem={({ item }) => <ResultRow hit={item} arabic={arabic} />}
      />
    </View>
  );
}

function ResultRow({ hit, arabic }: { hit: SearchHit; arabic: boolean }) {
  const colors = useTheme();
  const { t } = useT();
  return (
    <Pressable
      onPress={() => openVerse(hit.page, hit.key)}
      accessibilityRole="button"
      style={[
        styles.row,
        { borderBottomColor: colors.border },
      ]}>
      <View style={styles.meta}>
        <View style={[styles.keyPill, { borderColor: colors.border }]}>
          <ThemedText style={styles.keyText}>{hit.key}</ThemedText>
        </View>
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.flex}>
          {hit.surahName}
          {'  ·  '}
          {t('reader.search.page', { page: hit.page })}
        </ThemedText>
      </View>
      <ThemedText numberOfLines={3} style={arabic ? styles.arabic : styles.english}>
        {hit.text}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.edge,
    paddingBottom: Spacing.two,
  },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three + 2,
    minHeight: 48,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontFamily: Manrope.regular,
    fontSize: 16,
    paddingVertical: Spacing.two + 2,
  },
  list: {
    paddingHorizontal: Spacing.edge,
  },
  count: {
    paddingVertical: Spacing.two,
  },
  refRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.three,
    marginTop: Spacing.two,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  keyPill: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.two,
    minHeight: 24,
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 600,
  },
  flex: {
    flex: 1,
  },
  empty: {
    textAlign: 'center',
    paddingTop: Spacing.six,
    paddingHorizontal: Spacing.four,
  },
  row: {
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.one,
  },
  // Pickthall's English stays left to right when the app reads right to left.
  english: {
    textAlign: 'left',
    writingDirection: 'ltr',
    fontFamily: Fonts.sans,
    fontWeight: 400,
    fontSize: 16,
    lineHeight: 23,
  },
  arabic: {
    fontSize: 20,
    lineHeight: 36,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
});
