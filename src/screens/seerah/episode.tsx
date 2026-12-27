import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  markEpisodeRead,
  SEERAH_EPISODES,
  SEERAH_PERIODS,
  SEERAH_PLACES,
  seerahEpisode,
  seerahEvent,
  type Source,
} from '@/books/seerah';
import { ThemedText } from '@/components/themed-text';
import { ToolScroll } from '@/components/tool-layout';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { HadithCard, ReportCard, VerseBlock } from '@/screens/seerah/blocks';

/** One episode of the Seerah: our narration, the verses revealed about it and the hadith it rests on. */
export function SeerahEpisodeScreen({ id }: { id: string }) {
  const colors = useTheme();
  const event = seerahEvent(id);
  const episode = seerahEpisode(id);

  useEffect(() => {
    if (episode) markEpisodeRead(id);
  }, [id, episode]);

  if (!event || !episode) return null;
  const at = SEERAH_EPISODES.findIndex((e) => e.id === id);
  const prev = SEERAH_EPISODES[at - 1];
  const next = SEERAH_EPISODES[at + 1];

  return (
    <>
      <ToolScroll
        title={episode.title}
        subtitle={`${event.when} · ${SEERAH_PLACES[event.place]?.name ?? ''}`}
        contentStyle={styles.content}>
        <View style={styles.head}>
          {episode.titleAr ? (
            <ThemedText style={[styles.titleAr, { color: colors.pageText }]}>{episode.titleAr}</ThemedText>
          ) : null}
          <ThemedText type="small" themeColor="textSecondary">
            {event.note && event.note !== SEERAH_PERIODS[event.period]
              ? `${SEERAH_PERIODS[event.period]} · ${event.note}`
              : SEERAH_PERIODS[event.period]}
          </ThemedText>
          {episode.draft ? <DraftNotice /> : null}
        </View>

        {episode.blocks.map((b, i) =>
          b.type === 'text' ? (
            <ThemedText key={i} style={[styles.body, { color: colors.text }]}>
              {b.text}
            </ThemedText>
          ) : b.type === 'verses' ? (
            <VerseBlock key={i} range={b} />
          ) : b.type === 'report' ? (
            <ReportCard key={i} report={b} />
          ) : (
            <HadithCard key={i} hadith={b} meaning={b.meaning} />
          ),
        )}

        <SourceList sources={[...event.sources, ...episode.sources]} />

        <View style={styles.pager}>
          {prev ? <PagerLink label="Previous" title={prev.title} onPress={() => router.replace(`/seerah/${prev.id}`)} /> : <View style={styles.flex} />}
          {next ? <PagerLink label="Next" title={next.title} onPress={() => router.replace(`/seerah/${next.id}`)} alignEnd /> : null}
        </View>
      </ToolScroll>
    </>
  );
}

export function DraftNotice() {
  const colors = useTheme();
  return (
    <View style={[styles.draft, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <MaterialCommunityIcons name="progress-clock" size={16} color={colors.textSecondary} />
      <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
        Draft awaiting scholarly review. Not in the published app until it has been checked.
      </ThemedText>
    </View>
  );
}

/** Every source the episode rests on, so a reader can check it for themselves. */
function SourceList({ sources }: { sources: Source[] }) {
  const lines = [
    ...new Set(
      sources.map((s) =>
        s.type === 'quran'
          ? `Quran ${s.label}`
          : s.type === 'tafsir'
            ? `${s.tafsir} on ${s.label}`
            : s.type === 'hadith'
              ? `${s.name} ${s.cite} (${s.grade})`
              : `${s.book}${s.note ? `: ${s.note}` : ''}`,
      ),
    ),
  ];
  if (!lines.length) return null;
  return (
    <View style={styles.sources}>
      <ThemedText type="smallBold" themeColor="textSecondary">
        Sources
      </ThemedText>
      {lines.map((l) => (
        <ThemedText key={l} type="small" themeColor="textSecondary">
          {l}
        </ThemedText>
      ))}
    </View>
  );
}

function PagerLink({ label, title, onPress, alignEnd }: { label: string; title: string; onPress: () => void; alignEnd?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${title}`}
      style={({ pressed }) => [styles.flex, alignEnd && styles.end, pressed && { opacity: 0.6 }]}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="small" style={[styles.pagerTitle, alignEnd && styles.right]}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: Spacing.four,
  },
  head: {
    gap: Spacing.one,
    paddingTop: Spacing.two,
  },
  titleAr: {
    fontSize: 22,
    lineHeight: 36,
  },
  body: {
    fontSize: 16,
    lineHeight: 27,
    fontWeight: 400,
  },
  pagerTitle: {
    fontWeight: 600,
  },
  draft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  sources: {
    gap: Spacing.one,
  },
  pager: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  end: {
    alignItems: 'flex-end',
  },
  right: {
    textAlign: 'right',
  },
});
