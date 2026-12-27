import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Header, IconButton, Txt, Type } from '@/components/ui';
import { getSurahs } from '@/data/quran-db';
import { TAFSIRS, type TafsirId } from '@/data/tafsir';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { goBack } from '@/utils/navigation';

/** One tafsir book: choose a surah to read its commentary. */
export default function TafsirBookRoute() {
  const { id: raw } = useLocalSearchParams<{ id: string }>();
  const id = Number(raw) as TafsirId;
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const book = TAFSIRS.find((b) => b.id === id);
  const surahs = useMemo(() => getSurahs(db), [db]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <Header left={<IconButton icon="back" label={t('reader.controls.back')} onPress={goBack} />} title={book?.name ?? t('audio.tafsir.title')} />
      <FlatList
        data={surahs}
        keyExtractor={(s) => String(s.number)}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <Txt kind="caption" muted style={styles.section}>
            {book?.language === 'ar' ? t('audio.tafsir.arabicChoose') : t('audio.tafsir.englishChoose')}
          </Txt>
        }
        renderItem={({ item: s }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/tafsir/[id]/[surah]', params: { id: String(id), surah: String(s.number) } })}
            style={({ pressed }) => [styles.row, { borderBottomColor: colors.divider }, pressed && { opacity: 0.6 }]}>
            <Txt kind="caption" muted style={styles.number}>
              {s.number}
            </Txt>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt kind="label">{s.name}</Txt>
              <Txt kind="caption" muted>
                {t('audio.surah.meta', { meaning: s.meaning, n: s.verses })}
              </Txt>
            </View>
            <ThemedText style={[Type.body, styles.arabic]}>{s.nameArabic}</ThemedText>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 24 },
  section: { marginTop: 12, marginBottom: 8 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1 },
  number: { width: 26 },
  arabic: { fontSize: 20, lineHeight: 32, fontFamily: undefined },
});
