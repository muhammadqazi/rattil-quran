import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';

import { Loader } from '@/components/loader';
import { ThemedText } from '@/components/themed-text';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { translationById } from '@/data/translations';
import { useWordMeaning, wordLanguage } from '@/data/word-meanings';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { translationId } from '@/utils/reader-prefs';

/** The meaning of a tapped word, shown above the reader's controls. */
export function WordCard({
  word,
  onClose,
}: {
  word: { key: string; position: number; page: number };
  onClose: () => void;
}) {
  const colors = useTheme();
  const { t } = useT();
  const lang = wordLanguage(translationById(translationId.useValue()).language);
  const meaning = useWordMeaning(word.page, `${word.key}#${word.position}`, lang);
  const rtl = lang === 'ur';

  return (
    <Animated.View
      key={`${word.key}#${word.position}`}
      entering={FadeInDown.duration(220)}
      exiting={FadeOut.duration(150)}
      style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}
      accessibilityLiveRegion="polite">
      {meaning.status === 'ready' && meaning.word ? (
        <>
          <ThemedText style={[styles.arabic, { color: colors.text }]}>{meaning.word.ar}</ThemedText>
          <ThemedText style={[styles.meaning, rtl && styles.urdu]} numberOfLines={2}>
            {meaning.word.meaning}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.center} numberOfLines={1}>
            {meaning.word.translit ? `${meaning.word.translit}  ·  ` : ''}
            {word.key}
          </ThemedText>
        </>
      ) : meaning.status === 'error' ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t('reader.word.offline')}
        </ThemedText>
      ) : meaning.status === 'ready' ? (
        <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
          {t('reader.word.none')}
        </ThemedText>
      ) : (
        <Loader size={22} />
      )}
      <Pressable
        onPress={onClose}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={t('reader.word.close')}
        style={styles.close}>
        <MaterialCommunityIcons name="close" size={16} color={colors.textSecondary} />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'center',
    minWidth: 220,
    maxWidth: 340,
    alignItems: 'center',
    gap: 2,
    borderWidth: 1,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  arabic: {
    fontSize: 30,
    lineHeight: 50,
    textAlign: 'center',
  },
  meaning: {
    fontFamily: Fonts.sans,
    fontWeight: 500,
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
  },
  // Urdu reads best in the system Arabic-script font.
  urdu: {
    fontFamily: undefined,
    fontSize: 18,
    lineHeight: 30,
    writingDirection: 'rtl',
  },
  center: {
    textAlign: 'center',
  },
  close: {
    position: 'absolute',
    top: Spacing.two + 2,
    end: Spacing.two + 2,
  },
});
