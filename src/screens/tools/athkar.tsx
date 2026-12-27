import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ListRow, SectionLabel } from '@/components/list-row';
import { appAlert } from '@/components/app-dialog';
import { Icon } from '@/components/icon';
import { useShareImage } from '@/components/share-card';
import { ThemedText } from '@/components/themed-text';
import { ToolScroll } from '@/components/tool-layout';
import { IconButton, Panel, PillButton, Txt, Type } from '@/components/ui';
import { Manrope } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import {
  athkarProgress,
  CHAPTERS,
  chapterById,
  countFor,
  FEATURED,
  resetChapter,
  tapDhikr,
} from '@/tools/athkar';

/** Hisn al-Muslim: the daily collections first, then every chapter. */
export function AthkarIndexScreen() {
  const colors = useTheme();
  const { t } = useT();
  const [query, setQuery] = useState('');
  athkarProgress.useValue();
  const q = query.trim().toLowerCase();
  const chapters = CHAPTERS.filter((c) => !q || c.title.toLowerCase().includes(q) || c.titleAr.includes(query.trim()));

  return (
    <ToolScroll title={t('prayer.athkar.title')} subtitle="Hisn al-Muslim" leading="menu">
      {!q ? (
        <View style={styles.grid}>
          {FEATURED.map((f) => {
            const c = chapterById(f.id)!;
            const done = c.items.filter((it) => countFor(c.id, it.id) >= it.repeat).length;
            return (
              <Panel
                key={f.id}
                onPress={() => router.push({ pathname: '/athkar/[id]', params: { id: String(f.id) } })}
                style={styles.tile}>
                <Txt kind="label" style={styles.tileTitle}>
                  {f.label}
                </Txt>
                <ThemedText themeColor="textSecondary" style={styles.tileAr}>
                  {f.labelAr}
                </ThemedText>
                <Txt kind="caption" muted={done !== c.items.length}>
                  {t('prayer.athkar.todayCount', { done, total: c.items.length })}
                </Txt>
              </Panel>
            );
          })}
        </View>
      ) : null}

      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name="search" size={18} color={colors.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('prayer.athkar.search')}
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { color: colors.text }]}
        />
      </View>

      <View>
        <SectionLabel>{t('prayer.athkar.allChapters', { n: chapters.length })}</SectionLabel>
        {chapters.map((c, i) => (
          <ListRow
            key={c.id}
            title={c.title.charAt(0).toUpperCase() + c.title.slice(1)}
            subtitle={c.titleAr}
            onPress={() => router.push({ pathname: '/athkar/[id]', params: { id: String(c.id) } })}
            last={i === chapters.length - 1}
          />
        ))}
      </View>

      <Txt kind="caption" muted>
        {t('prayer.athkar.source')}
      </Txt>
    </ToolScroll>
  );
}

/**
 * One chapter, one supplication at a time (the design's stepper): the bars show how far through,
 * the big circle counts the repetitions, Previous and Next move between them.
 */
export function AthkarChapterScreen({ id }: { id: number }) {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const chapter = chapterById(id);
  athkarProgress.useValue();
  const { share, host: shareHost } = useShareImage();
  // Start at the first one not yet finished today.
  const [index, setIndex] = useState(() => {
    if (!chapter) return 0;
    const open = chapter.items.findIndex((it) => countFor(chapter.id, it.id) < it.repeat);
    return open < 0 ? 0 : open;
  });
  if (!chapter) return null;
  const total = chapter.items.length;
  const i = Math.min(index, total - 1);
  const item = chapter.items[i];
  const count = countFor(chapter.id, item.id);
  const complete = count >= item.repeat;
  const last = i === total - 1;
  const title = chapter.title.charAt(0).toUpperCase() + chapter.title.slice(1);

  const tap = () => {
    if (complete) return;
    tapDhikr(chapter.id, item.id, item.repeat);
    Haptics.impactAsync(count + 1 >= item.repeat ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/athkar'));

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.bar}>
        <IconButton icon="close" label={t('common.close')} onPress={close} />
        <View style={[styles.stepChip, { backgroundColor: colors.text }]}>
          <ThemedText numberOfLines={1} style={[styles.stepText, { color: colors.background }]}>
            {t('tools.athkar.step', { n: i + 1, total })}
          </ThemedText>
        </View>
        <IconButton
          icon="share"
          label={t('prayer.athkar.share')}
          onPress={() => share({ arabic: item.ar, translation: item.en, reference: 'Hisn al-Muslim' })}
        />
      </View>

      {/* How far through: one bar per supplication, the current one filled by its count. */}
      <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {chapter.items.map((it, n) => {
          const c = countFor(chapter.id, it.id);
          const fill = n < i ? 1 : n === i ? Math.min(1, c / it.repeat) : c >= it.repeat ? 1 : 0;
          return (
            <View key={it.id} style={[styles.track, { backgroundColor: colors.border }]}>
              <View style={[styles.fill, { width: `${fill * 100}%`, backgroundColor: colors.text }]} />
            </View>
          );
        })}
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Txt kind="caption" muted style={styles.centre}>
          {title}
        </Txt>
        <Txt kind="caption" muted style={styles.centre}>
          {item.repeat === 1 ? t('tools.athkar.once') : t('tools.athkar.times', { n: item.repeat })}
        </Txt>
        <ThemedText style={[styles.arabic, { color: colors.pageText }]}>{item.ar}</ThemedText>
        {item.tr ? (
          <ThemedText themeColor="textSecondary" style={[Type.small, styles.centre]}>
            {item.tr}
          </ThemedText>
        ) : null}
        {item.en ? <ThemedText style={[styles.english, { color: colors.translationText }]}>{item.en}</ThemedText> : null}
        <ThemedText themeColor="textSecondary" style={[styles.source, styles.centre]}>
          Hisn al-Muslim
        </ThemedText>
      </ScrollView>

      <Pressable
        onPress={tap}
        onLongPress={() =>
          appAlert(t('prayer.athkar.reset'), undefined, [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('prayer.athkar.reset'), style: 'destructive', onPress: () => resetChapter(chapter.id) },
          ])
        }
        accessibilityRole="button"
        accessibilityLabel={t('prayer.athkar.count', { count, total: item.repeat })}
        accessibilityHint={t('prayer.athkar.reset')}
        style={({ pressed }) => [styles.counter, { borderColor: complete ? colors.text : colors.border }, pressed && styles.pressed]}>
        {complete ? (
          <Icon name="check" size={36} color={colors.text} />
        ) : (
          <>
            <ThemedText style={styles.count}>{count}</ThemedText>
            <Txt kind="caption" muted>
              {t('tools.athkar.of', { n: item.repeat })}
            </Txt>
          </>
        )}
      </Pressable>

      <View style={styles.nav}>
        <PillButton
          variant="outline"
          label={t('tools.athkar.previous')}
          onPress={() => setIndex(Math.max(0, i - 1))}
          disabled={i === 0}
          style={styles.flex}
        />
        <PillButton
          label={last ? t('tools.athkar.finish') : t('tools.athkar.next')}
          onPress={() => (last ? close() : setIndex(i + 1))}
          style={styles.flex}
        />
      </View>
      {shareHost}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, gap: 4 },
  tileTitle: { fontSize: 17, lineHeight: 22 },
  tileAr: { fontSize: 16, lineHeight: 28 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1 },
  input: { flex: 1, fontFamily: Manrope.regular, fontSize: 16, paddingVertical: 13 },
  screen: { flex: 1, paddingHorizontal: 24 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, marginHorizontal: -14 },
  stepChip: { height: 34, paddingHorizontal: 16, borderRadius: 17, alignItems: 'center', justifyContent: 'center', flexShrink: 1 },
  stepText: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  bars: { flexDirection: 'row', gap: 2, marginTop: 14 },
  track: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 3 },
  body: { flexGrow: 1, justifyContent: 'center', paddingVertical: 24, gap: 4 },
  centre: { textAlign: 'center' },
  arabic: { marginTop: 12, fontSize: 25, lineHeight: 52, textAlign: 'center', writingDirection: 'rtl' },
  english: { marginTop: 14, fontSize: 17, lineHeight: 25, fontWeight: '500', letterSpacing: -0.1, textAlign: 'center' },
  source: { marginTop: 10, fontSize: 12, lineHeight: 16 },
  counter: {
    alignSelf: 'center',
    width: 132,
    height: 132,
    borderRadius: 66,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  pressed: { opacity: 0.6, transform: [{ scale: 0.98 }] },
  count: { fontSize: 40, lineHeight: 44, fontWeight: '600', letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  nav: { flexDirection: 'row', gap: 10, marginTop: 24 },
});
