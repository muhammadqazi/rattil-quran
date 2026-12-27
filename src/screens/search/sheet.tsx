import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Sheet, Txt, Type } from '@/components/ui';
import { Manrope } from '@/constants/theme';
import { getSurahs, parseVerseRef, searchVerses, type SearchHit, type Surah } from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { hasArabic, normalizeArabic } from '@/utils/arabic-normalize';
import { readyPage } from '@/utils/page-fonts';

type Item =
  | { kind: 'ref'; key: string; page: number }
  | { kind: 'surah'; surah: Surah }
  | { kind: 'label'; text: string }
  | { kind: 'verse'; hit: SearchHit };

/** Lower case, letters and digits only, so "al-fatihah", "Al Fatiha" and "alfatiha" all match. */
const fold = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * Search from Home: all 114 surahs ready to scroll, filtered as you type (by name, meaning or
 * number), with matching verses and a "go to 2:255" row underneath.
 */
export function SearchSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { t, lang } = useT();
  const [text, setText] = useState('');
  const query = useDeferredValue(text);
  const surahs = useMemo(() => getSurahs(db), [db]);
  const arabicNames = lang === 'ar' || lang === 'ur';

  const items = useMemo<Item[]>(() => {
    const q = query.trim();
    if (!q) return surahs.map((surah) => ({ kind: 'surah', surah }));
    const arabic = hasArabic(q);
    const ref = parseVerseRef(db, q);
    const folded = arabic ? normalizeArabic(q) : fold(q);
    const matches = surahs.filter((s) =>
      arabic
        ? normalizeArabic(s.nameArabic).includes(folded)
        : String(s.number) === q || fold(s.name).includes(folded) || fold(s.meaning).includes(folded),
    );
    const hits = q.length >= 2 && !ref && !/^\d+$/.test(q) ? searchVerses(db, arabic ? folded : q, arabic, 60) : [];
    return [
      ...(ref ? [{ kind: 'ref' as const, key: ref.key, page: ref.page }] : []),
      ...matches.map((surah) => ({ kind: 'surah' as const, surah })),
      ...(hits.length ? [{ kind: 'label' as const, text: t('search.verses') }] : []),
      ...hits.map((hit) => ({ kind: 'verse' as const, hit })),
    ];
  }, [db, query, surahs, t]);

  const close = () => {
    setText('');
    onClose();
  };
  const open = (page: number, verse?: string) => {
    close();
    readyPage(page, 1500).then(() =>
      router.push({ pathname: '/reader', params: verse ? { page: String(page), verse } : { page: String(page) } }),
    );
  };

  const surahCount = items.filter((i) => i.kind === 'surah').length;

  return (
    <Sheet visible={visible} onClose={close} scroll={false} maxHeight="92%">
      <View style={{ height: height - insets.top - 120 }}>
        <View style={styles.bar}>
          <View style={[styles.field, { borderColor: colors.border }]}>
            <Icon name="search" size={18} color={colors.textSecondary} />
            <TextInput
              value={text}
              onChangeText={setText}
              autoCorrect={false}
              returnKeyType="search"
              clearButtonMode="while-editing"
              placeholder={t('search.placeholder')}
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel={t('home.search')}
              style={[styles.input, { color: colors.text }]}
            />
          </View>
          <Pressable onPress={close} hitSlop={10} accessibilityRole="button" style={({ pressed }) => pressed && styles.pressed}>
            <ThemedText style={[Type.label, styles.cancel]}>{t('reader.cancel')}</ThemedText>
          </Pressable>
        </View>
        <Txt kind="caption" muted style={styles.count}>
          {t('search.surahCount', { n: surahCount })}
        </Txt>
        <FlatList
          data={items}
          keyExtractor={(i) => (i.kind === 'surah' ? `s${i.surah.number}` : i.kind === 'verse' ? `v${i.hit.key}` : i.kind === 'ref' ? `r${i.key}` : 'label')}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          renderItem={({ item }) => {
            if (item.kind === 'label') {
              return (
                <Txt kind="caption" muted style={styles.label}>
                  {item.text}
                </Txt>
              );
            }
            if (item.kind === 'ref') {
              return (
                <Pressable
                  onPress={() => open(item.page, item.key)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.row, { borderBottomColor: colors.divider }, pressed && styles.pressed]}>
                  <View style={styles.badge}>
                    <Icon name="forward" size={16} color={colors.textSecondary} />
                  </View>
                  <Txt kind="label" style={styles.flex}>
                    {t('reader.search.goTo', { key: item.key, page: item.page })}
                  </Txt>
                </Pressable>
              );
            }
            if (item.kind === 'verse') {
              const h = item.hit;
              return (
                <Pressable
                  onPress={() => open(h.page, h.key)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.verse, { borderBottomColor: colors.divider }, pressed && styles.pressed]}>
                  <Txt kind="caption" muted>
                    {h.surahName} {h.key}
                  </Txt>
                  <ThemedText numberOfLines={2} style={hasArabic(h.text) ? styles.arabicHit : [Type.small, styles.ltr]}>
                    {h.text}
                  </ThemedText>
                </Pressable>
              );
            }
            const s = item.surah;
            const placeName = t(s.revelation === 'makkah' ? 'reader.meccan' : 'reader.medinan');
            return (
              <Pressable
                onPressIn={() => readyPage(s.pageStart, 0)}
                onPress={() => open(s.pageStart)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.row, { borderBottomColor: colors.divider }, pressed && styles.pressed]}>
                <View style={styles.badge}>
                  <ThemedText themeColor="textSecondary" style={styles.badgeText} numberOfLines={1} adjustsFontSizeToFit>
                    {s.number}
                  </ThemedText>
                </View>
                <View style={styles.flex}>
                  <ThemedText numberOfLines={1} style={styles.name}>
                    {arabicNames ? s.nameArabic : s.name}
                  </ThemedText>
                  <Txt kind="tiny" muted numberOfLines={1} style={styles.meta}>
                    {lang === 'en'
                      ? t('search.surahMeta', { meaning: s.meaning, verses: s.verses, place: placeName })
                      : t('search.surahMetaShort', { verses: s.verses, place: placeName })}
                  </Txt>
                </View>
                {arabicNames ? null : <ThemedText style={[styles.arabic, { color: colors.text }]}>{s.nameArabic}</ThemedText>}
              </Pressable>
            );
          }}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  bar: { marginTop: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  field: { flex: 1, height: 48, borderRadius: 24, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  input: { flex: 1, fontFamily: Manrope.regular, fontSize: 15, paddingVertical: 0 },
  cancel: { fontFamily: Manrope.medium },
  count: { marginTop: 18, marginBottom: 2 },
  label: { marginTop: 18, marginBottom: 2 },
  // Plain numbers, no boxes, like the Quran list.
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1 },
  badge: { width: 26, alignItems: 'center' },
  badgeText: { fontFamily: Manrope.medium, fontSize: 13, lineHeight: 16 },
  name: { fontFamily: Manrope.medium, fontSize: 15, lineHeight: 20 },
  meta: { marginTop: 3, fontSize: 12, lineHeight: 16 },
  arabic: { fontSize: 18, lineHeight: 30, writingDirection: 'rtl' },
  verse: { paddingVertical: 12, gap: 4, borderBottomWidth: 1 },
  arabicHit: { fontSize: 19, lineHeight: 34, textAlign: 'right', writingDirection: 'rtl' },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
});
