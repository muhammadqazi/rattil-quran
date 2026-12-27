import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { loadTafsirPage } from '@/books/tafsir-book';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Chip, Header, IconButton, Txt, Type } from '@/components/ui';
import { Manrope } from '@/constants/theme';
import { getSurahs } from '@/data/quran-db';
import { parseTafsirHtml, TAFSIRS, type TafsirId } from '@/data/tafsir';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { goBack } from '@/utils/navigation';

type Item = { key: string; html: string };

/** Body text sizes the header's type button steps through. */
const SIZES = [
  { fontSize: 14, lineHeight: 23 },
  { fontSize: 15, lineHeight: 25 },
  { fontSize: 17, lineHeight: 28 },
] as const;

/** TafsirRead board: one surah's commentary as a continuous article, loaded as you scroll. */
export default function TafsirReadRoute() {
  const params = useLocalSearchParams<{ id: string; surah: string }>();
  const id = Number(params.id) as TafsirId;
  const surah = Number(params.surah);
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const info = useMemo(() => getSurahs(db)[surah - 1], [db, surah]);
  const book = TAFSIRS.find((b) => b.id === id);
  const arabicBook = book?.language === 'ar';
  const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'loading' | 'idle' | 'done' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [size, setSize] = useState(1);
  const [books, setBooks] = useState(false);
  const body = SIZES[size];

  useEffect(() => {
    let live = true;
    loadTafsirPage(id, surah, info.verses, page).then(
      (r) => {
        if (!live) return;
        setItems((prev) => [...prev, ...r.items]);
        setStatus(r.hasMore ? 'idle' : 'done');
      },
      () => live && setStatus('error'),
    );
    return () => {
      live = false;
    };
  }, [id, surah, info.verses, page, attempt]);

  const loadMore = useCallback(() => {
    if (status !== 'idle') return;
    setStatus('loading');
    setPage((p) => p + 1);
  }, [status]);

  const verseText = useCallback(
    (key: string) => db.getFirstSync<{ text: string }>('SELECT text FROM verses WHERE key = ?', key)?.text ?? '',
    [db],
  );

  const last = items.length ? Number(items[items.length - 1].key.split(':')[1]) : 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <Header
        left={<IconButton icon="back" label={t('reader.controls.back')} onPress={goBack} />}
        title={info.name}
        right={<IconButton icon="type" label={t('read.tafsir.textSize')} onPress={() => setSize((s) => (s + 1) % SIZES.length)} />}
      />
      <View style={styles.chips}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('read.tafsir.books')}
          accessibilityState={{ expanded: books }}
          onPress={() => setBooks((b) => !b)}
          style={({ pressed }) => [styles.chip, { borderColor: colors.border }, pressed && { opacity: 0.6 }]}>
          <ThemedText numberOfLines={1} style={[Type.caption, { flexShrink: 1 }]}>
            {book?.name}
          </ThemedText>
          <Icon name="forward" size={14} color={colors.text} />
        </Pressable>
        {last ? (
          <View style={[styles.chip, { borderColor: colors.border }]}>
            <Txt kind="caption" muted>
              {last === 1 ? t('read.tafsir.verse', { n: 1 }) : t('read.tafsir.verses', { from: 1, to: last })}
            </Txt>
          </View>
        ) : null}
      </View>
      {books ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.books}>
          {TAFSIRS.map((b) => (
            <Chip
              key={b.id}
              label={b.name}
              selected={b.id === id}
              onPress={() => {
                setBooks(false);
                if (b.id !== id) router.replace({ pathname: '/tafsir/[id]/[surah]', params: { id: String(b.id), surah: String(surah) } });
              }}
            />
          ))}
        </ScrollView>
      ) : null}

      <FlatList
        data={items}
        keyExtractor={(it) => it.key}
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 48 }]}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const blocks = parseTafsirHtml(item.html);
          return (
            <View style={styles.entry}>
              <Txt kind="caption" muted>
                {t('read.tafsir.verse', { n: Number(item.key.split(':')[1]) })}
              </Txt>
              <ThemedText style={[styles.verse, { color: colors.pageText }]}>{verseText(item.key)}</ThemedText>
              {blocks.length ? (
                blocks.map((b, i) => (
                  <ThemedText
                    key={i}
                    style={
                      b.type === 'heading'
                        ? styles.heading
                        : b.arabic || arabicBook
                          ? styles.arabic
                          : [styles.text, body, { color: colors.textSecondary }]
                    }>
                    {b.text}
                  </ThemedText>
                ))
              ) : (
                <Txt kind="small" muted>
                  {t('audio.tafsir.withNeighbours')}
                </Txt>
              )}
            </View>
          );
        }}
        ListFooterComponent={
          status === 'loading' ? (
            <ActivityIndicator color={colors.textSecondary} style={styles.footer} />
          ) : status === 'error' ? (
            <Pressable
              onPress={() => {
                setStatus('loading');
                setAttempt((a) => a + 1);
              }}
              accessibilityRole="button"
              style={styles.footer}>
              <Txt muted style={{ textAlign: 'center' }}>
                {t('audio.tafsir.offline')}
              </Txt>
            </Pressable>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 24, marginTop: 10 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  books: { gap: 8, paddingHorizontal: 24, paddingTop: 10 },
  content: { paddingHorizontal: 24, paddingTop: 8 },
  entry: { gap: 12, paddingTop: 22 },
  verse: { fontSize: 22, lineHeight: 42, textAlign: 'right', writingDirection: 'rtl' },
  heading: { fontFamily: Manrope.semibold, fontSize: 17, lineHeight: 24, letterSpacing: -0.2 },
  text: { fontFamily: Manrope.regular },
  arabic: { fontSize: 20, lineHeight: 36, textAlign: 'right', writingDirection: 'rtl' },
  footer: { paddingVertical: 32, alignItems: 'center' },
});
