import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';

import { StarBloom } from '@/components/star-bloom';
import { ThemedText } from '@/components/themed-text';
import { PillButton } from '@/components/tool-layout';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { khatmCelebration } from '@/utils/reading-stats';

const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
};

/**
 * Shown over the reader when the last page of the Quran is read: the star blooms, with a
 * supplication from the Quran (Al-Baqarah 2:127) and a way to begin again.
 */
export function KhatmCelebration({ onStartAgain }: { onStartAgain: () => void }) {
  const colors = useTheme();
  const { t } = useT();
  const count = khatmCelebration.useValue();

  useEffect(() => {
    if (count) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [count]);

  if (!count) return null;
  const close = () => khatmCelebration.set(null);

  return (
    <Animated.View
      entering={FadeIn.duration(500)}
      exiting={FadeOut.duration(300)}
      style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: colors.page }]}
      accessibilityViewIsModal>
      <View style={styles.center}>
        <StarBloom active />
        <Animated.View entering={FadeInDown.delay(900).duration(600)} style={styles.text}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.kicker}>
            {count === 1
              ? t('reader.khatm.first')
              : t('reader.khatm.nth', { n: count, nth: ordinal(count).toUpperCase() })}
          </ThemedText>
          <ThemedText type="display" style={styles.title}>
            {t('reader.khatm.title')}
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.centerText}>
            {t('reader.khatm.prayer')}
          </ThemedText>
          <View style={[styles.dua, { borderColor: colors.border }]}>
            <ThemedText style={[styles.duaAr, { color: colors.pageText }]}>
              رَبَّنَا تَقَبَّلْ مِنَّآ ۖ إِنَّكَ أَنتَ ٱلسَّمِيعُ ٱلْعَلِيمُ
            </ThemedText>
            <ThemedText style={[styles.duaEn, { color: colors.translationText }]}>
              “Our Lord, accept this from us. You are the All-Hearing, the All-Knowing.”
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Al-Baqarah 2:127
            </ThemedText>
          </View>
        </Animated.View>
      </View>
      <Animated.View entering={FadeIn.delay(1400).duration(500)} style={styles.actions}>
        <PillButton
          label={t('reader.khatm.again')}
          onPress={() => {
            close();
            onStartAgain();
          }}
          style={styles.primary}
        />
        <Pressable onPress={close} accessibilityRole="button" hitSlop={8} style={styles.secondary}>
          <ThemedText themeColor="textSecondary">{t('reader.khatm.close')}</ThemedText>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    zIndex: 40,
    paddingHorizontal: Spacing.four,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  text: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  kicker: {
    fontWeight: 500,
    letterSpacing: 1.4,
  },
  title: {
    textAlign: 'center',
    fontSize: 30,
    lineHeight: 36,
  },
  centerText: {
    textAlign: 'center',
  },
  dua: {
    marginTop: Spacing.two,
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.four,
  },
  duaAr: {
    fontSize: 24,
    lineHeight: 44,
    textAlign: 'center',
  },
  duaEn: {
    fontFamily: Fonts.sans,
    fontWeight: 400,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  actions: {
    paddingBottom: Spacing.six,
    gap: Spacing.three,
    alignItems: 'center',
  },
  primary: {
    alignSelf: 'stretch',
  },
  secondary: {
    paddingVertical: Spacing.two,
  },
});
