import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { SUNNAH_CARDS, SUNNAH_TOPICS, sunnahCard, sunnahPractised, toggleSunnahPractised } from '@/books/seerah';
import { ThemedText } from '@/components/themed-text';
import { ToolScroll } from '@/components/tool-layout';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HadithCard } from '@/screens/seerah/blocks';
import { DraftNotice } from '@/screens/seerah/episode';

/** One Sunnah: the hadith that show it, one way to follow it today, and a way to mark it done. */
export function SunnahCardScreen({ id }: { id: string }) {
  const colors = useTheme();
  const card = sunnahCard(id);
  const practised = sunnahPractised.useValue();
  if (!card) return null;
  const done = practised.includes(card.id);
  const topic = SUNNAH_TOPICS.find(([key]) => key === card.topic)?.[1] ?? '';
  const inTopic = SUNNAH_CARDS.filter((c) => c.topic === card.topic);
  const at = inTopic.findIndex((c) => c.id === card.id);
  const next = inTopic[at + 1];

  return (
    <ToolScroll title={card.title} subtitle={topic} contentStyle={styles.content}>
      {card.draft ? <DraftNotice /> : null}

      {card.hadith.map((h, i) => (
        <HadithCard key={i} hadith={h} meaning={h.meaning} />
      ))}

      <View style={[styles.try, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <ThemedText type="small" themeColor="textSecondary">
          Try it today
        </ThemedText>
        <ThemedText style={styles.tryText}>{card.tryToday}</ThemedText>
        <Pressable
          onPress={() => {
            if (!done) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            toggleSunnahPractised(card.id);
          }}
          accessibilityRole="button"
          accessibilityState={{ checked: done }}
          style={({ pressed }) => [
            styles.mark,
            done ? { backgroundColor: colors.accent } : { borderColor: colors.border, borderWidth: 1 },
            pressed && { opacity: 0.7 },
          ]}>
          <MaterialCommunityIcons name="check" size={18} color={done ? colors.onAccent : colors.text} />
          <ThemedText type="small" style={[styles.markLabel, { color: done ? colors.onAccent : colors.text }]}>
            {done ? 'Practised' : 'I did this'}
          </ThemedText>
        </Pressable>
      </View>

      {next ? (
        <Pressable
          onPress={() => router.replace({ pathname: '/sunnah/[id]', params: { id: next.id } })}
          accessibilityRole="button"
          accessibilityLabel={`Next: ${next.title}`}
          style={({ pressed }) => [styles.next, { borderTopColor: colors.border }, pressed && { opacity: 0.6 }]}>
          <View style={styles.flex}>
            <ThemedText type="small" themeColor="textSecondary">
              Next in {topic}
            </ThemedText>
            <ThemedText style={styles.nextTitle}>{next.title}</ThemedText>
          </View>
          <MaterialCommunityIcons name="arrow-right" size={20} color={colors.text} />
        </Pressable>
      ) : null}
    </ToolScroll>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: Spacing.four,
  },
  try: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.four - 4,
    gap: Spacing.two,
  },
  tryText: {
    fontSize: 17,
    lineHeight: 26,
    fontWeight: 400,
  },
  markLabel: {
    fontWeight: 600,
  },
  mark: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one + 2,
    minHeight: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.full,
    marginTop: Spacing.two,
  },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  nextTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 500,
  },
});
