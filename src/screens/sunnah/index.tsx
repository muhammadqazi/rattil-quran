import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SUNNAH_CARDS, SUNNAH_TOPICS, sunnahOfTheDay, sunnahPractised } from '@/books/seerah';
import { ThemedText } from '@/components/themed-text';
import { NumberCircle, ToolScroll } from '@/components/tool-layout';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const TOPIC_ICONS: Record<string, IconName> = {
  daily: 'white-balance-sunny',
  worship: 'hands-pray',
  character: 'heart-outline',
  people: 'account-group-outline',
  appearance: 'moon-waning-crescent',
};

const openCard = (id: string) => router.push({ pathname: '/sunnah/[id]', params: { id } });

/**
 * "His way" ﷺ: today's Sunnah set apart at the top, then the topics as tiles, each showing how
 * many of its Sunnahs the reader has practised. A tile opens the topic's list.
 */
export function SunnahScreen() {
  const colors = useTheme();
  const today = sunnahOfTheDay();
  const practised = sunnahPractised.useValue();

  return (
    <ToolScroll title="His way ﷺ" subtitle={`${practised.length} of ${SUNNAH_CARDS.length} practised`} leading="menu">
      {today ? (
        <Pressable
          onPress={() => openCard(today.id)}
          accessibilityRole="button"
          accessibilityLabel={`Today's Sunnah: ${today.title}`}
          style={({ pressed }) => [styles.today, { borderColor: colors.border, backgroundColor: colors.surface }, pressed && { opacity: 0.7 }]}>
          <ThemedText type="small" themeColor="textSecondary">
            Today&apos;s Sunnah
          </ThemedText>
          <ThemedText style={styles.todayTitle}>{today.title}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
            {today.tryToday}
          </ThemedText>
          <View style={styles.todayMore}>
            <ThemedText type="small" style={styles.strong}>
              Read the hadith
            </ThemedText>
            <MaterialCommunityIcons name="arrow-right" size={16} color={colors.text} />
          </View>
        </Pressable>
      ) : null}

      <View style={styles.grid}>
        {SUNNAH_TOPICS.map(([key, label]) => {
          const cards = SUNNAH_CARDS.filter((c) => c.topic === key);
          const done = cards.filter((c) => practised.includes(c.id)).length;
          return (
            <Pressable
              key={key}
              onPress={() => router.push({ pathname: '/sunnah/topic/[topic]', params: { topic: key } })}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${cards.length} Sunnahs, ${done} practised`}
              style={({ pressed }) => [
                styles.tile,
                { backgroundColor: colors.surface, borderColor: colors.border },
                pressed && { transform: [{ scale: 0.97 }] },
              ]}>
              <MaterialCommunityIcons name={TOPIC_ICONS[key] ?? 'star-four-points-outline'} size={24} color={colors.text} />
              <View style={styles.tileText}>
                <ThemedText style={styles.tileTitle}>{label}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {done ? `${done} of ${cards.length} practised` : `${cards.length} Sunnahs`}
                </ThemedText>
              </View>
              <View style={[styles.track, { backgroundColor: colors.border }]}>
                <View style={[styles.fill, { width: `${(done / Math.max(cards.length, 1)) * 100}%`, backgroundColor: colors.accent }]} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </ToolScroll>
  );
}

/** One topic's Sunnahs as a quiet list of titles; the practised ones carry a check. */
export function SunnahTopicScreen({ topic }: { topic: string }) {
  const colors = useTheme();
  const practised = sunnahPractised.useValue();
  const label = SUNNAH_TOPICS.find(([key]) => key === topic)?.[1] ?? 'His way';
  const cards = SUNNAH_CARDS.filter((c) => c.topic === topic);
  const done = cards.filter((c) => practised.includes(c.id)).length;

  return (
    <ToolScroll title={label} subtitle={`${done} of ${cards.length} practised`}>
      <View>
        {cards.map((c, i) => {
          const isDone = practised.includes(c.id);
          return (
            <Pressable
              key={c.id}
              onPress={() => openCard(c.id)}
              accessibilityRole="button"
              accessibilityLabel={isDone ? `${c.title}, practised` : c.title}
              style={({ pressed }) => [
                styles.row,
                i < cards.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
                pressed && { opacity: 0.6 },
              ]}>
              <NumberCircle n={i + 1} size={32} />
              <ThemedText style={styles.rowTitle}>{c.title}</ThemedText>
              <MaterialCommunityIcons
                name={isDone ? 'check' : 'chevron-right'}
                size={isDone ? 18 : 20}
                color={isDone ? colors.text : colors.textSecondary}
              />
            </Pressable>
          );
        })}
      </View>
    </ToolScroll>
  );
}

const styles = StyleSheet.create({
  strong: {
    fontWeight: 600,
  },
  today: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.four - 4,
    gap: Spacing.two,
  },
  todayTitle: {
    fontFamily: Fonts.serif,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.6,
  },
  todayMore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.one,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  tile: {
    flexBasis: '46%',
    flexGrow: 1,
    minHeight: 132,
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.three,
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  tileText: {
    gap: 2,
  },
  tileTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 600,
  },
  track: {
    height: 2,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 64,
    paddingVertical: Spacing.two,
  },
  rowTitle: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 500,
  },
});
