import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Header, IconButton, Txt, Type } from '@/components/ui';
import { Manrope } from '@/constants/theme';
import { TAFSIRS } from '@/data/tafsir';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { goBack } from '@/utils/navigation';

/** TafsirBooks board: the eight books, English then Arabic; each opens its surah list. */
export default function TafsirBooksRoute() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const groups = [
    { label: t('audio.tafsir.englishChoose'), books: TAFSIRS.filter((b) => b.language === 'en') },
    { label: t('audio.tafsir.arabicChoose'), books: TAFSIRS.filter((b) => b.language === 'ar') },
  ];
  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <Header
        left={<IconButton icon="back" label={t('reader.controls.back')} onPress={goBack} />}
        title={t('audio.tafsir.title')}
      />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
        <ThemedText accessibilityRole="header" style={[Type.title, { marginTop: 18 }]}>
          {t('audio.tafsir.title')}
        </ThemedText>
        <Txt muted style={{ marginTop: 4 }}>
          {t('audio.tafsir.subtitle')}
        </Txt>
        {groups.map((g) => (
          <View key={g.label}>
            <Txt kind="caption" muted style={styles.section}>
              {g.label}
            </Txt>
            {g.books.map((b) => (
              <Pressable
                key={b.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/tafsir/[id]', params: { id: String(b.id) } })}
                style={({ pressed }) => [styles.row, { borderBottomColor: colors.divider }, pressed && { opacity: 0.6 }]}>
                <ThemedText style={b.language === 'ar' ? styles.arabic : styles.name}>{b.name}</ThemedText>
                <Icon name="forward" size={18} color={colors.textSecondary} />
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 24 },
  section: { marginTop: 24, marginBottom: 8 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1 },
  name: { flex: 1, fontFamily: Manrope.medium, fontSize: 15, lineHeight: 20 },
  arabic: { flex: 1, fontSize: 19, lineHeight: 30, textAlign: 'right', writingDirection: 'rtl' },
});
