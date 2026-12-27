import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Loader } from '@/components/loader';
import { collectionByKey, COLLECTIONS, loadHadithBook, type Hadith } from '@/books/hadith';
import { loadTafsirPage } from '@/books/tafsir-book';
import { ListRow } from '@/components/list-row';
import { COLLAPSE, TAB_HEADER_HEIGHT } from '@/components/screen';
import { useShareImage } from '@/components/share-card';
import { ThemedText } from '@/components/themed-text';
import { NumberCircle, Panel, ToolList, ToolScroll } from '@/components/tool-layout';
import { Radius, Spacing } from '@/constants/theme';
import { getSurahs } from '@/data/quran-db';
import { parseTafsirHtml, TAFSIRS, type TafsirId } from '@/data/tafsir';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';

const chevron = (color: string, rtl: boolean) => (
  <Icon name={rtl ? 'back' : 'forward'} size={16} color={color} />
);

/** Every hadith collection, opened from the drawer. */
export function HadithIndexScreen() {
  const { t, tag } = useT();
  return (
    <ToolScroll title={t('audio.hadith.title')} subtitle={t('audio.hadith.subtitle')} leading="menu">
      <View>
        {COLLECTIONS.map((c, i) => (
          <ListRow
            key={c.key}
            title={c.name}
            subtitle={t(c.sections.length === 1 ? 'audio.hadith.count.one' : 'audio.hadith.count.other', {
              total: c.total.toLocaleString(tag),
              n: c.sections.length,
            })}
            trailing={<ThemedText style={styles.arabicName}>{c.nameAr}</ThemedText>}
            onPress={() => router.push({ pathname: '/hadith/[key]', params: { key: c.key } })}
            last={i === COLLECTIONS.length - 1}
          />
        ))}
      </View>
    </ToolScroll>
  );
}

/** Every tafsir, opened from the drawer. */
export function TafsirIndexScreen() {
  const colors = useTheme();
  const { t, rtl } = useT();
  return (
    <ToolScroll title={t('audio.tafsir.title')} subtitle={t('audio.tafsir.subtitle')} leading="menu">
      <View>
        {TAFSIRS.map((tf, i) => (
          <ListRow
            key={tf.id}
            title={tf.name}
            subtitle={tf.language === 'ar' ? t('audio.tafsir.arabic') : t('audio.tafsir.english')}
            trailing={chevron(colors.textSecondary, rtl)}
            onPress={() => router.push({ pathname: '/tafsir/[id]', params: { id: String(tf.id) } })}
            last={i === TAFSIRS.length - 1}
          />
        ))}
      </View>
    </ToolScroll>
  );
}

// ---- Hadith --------------------------------------------------------------------------------

export function HadithCollectionScreen({ collectionKey }: { collectionKey: string }) {
  const colors = useTheme();
  const { t, tag } = useT();
  const c = collectionByKey(collectionKey);
  if (!c) return null;
  return (
    <>
      <ToolScroll title={c.name} subtitle={t(c.sections.length === 1 ? 'audio.hadith.count.one' : 'audio.hadith.count.other', { total: c.total.toLocaleString(tag), n: c.sections.length })}>
        <ThemedText style={[styles.bigArabic, { color: colors.pageText }]}>{c.nameAr}</ThemedText>
        <View>
          {c.sections.map((s, i) => (
            <ListRow
              key={s.n}
              title={s.title}
              subtitle={s.first === s.last ? t('audio.hadith.number', { n: s.first }) : t('audio.hadith.range', { first: s.first, last: s.last })}
              leading={<NumberCircle n={s.n} />}
              onPress={() =>
                router.push({ pathname: '/hadith/[key]/[book]', params: { key: c.key, book: String(s.n) } })
              }
              last={i === c.sections.length - 1}
            />
          ))}
        </View>
        <ThemedText type="small" themeColor="textSecondary">
          {t('audio.hadith.source')}
        </ThemedText>
      </ToolScroll>
    </>
  );
}

/** One book of a collection; `focus` (a hadith's index) scrolls to that hadith and marks it. */
export function HadithBookScreen({ collectionKey, book, focus }: { collectionKey: string; book: number; focus?: number }) {
  const listRef = useRef<FlatList<Hadith>>(null);
  // Room for the header (compact once scrolled), so the hadith isn't tucked under it.
  const headerSpace = useSafeAreaInsets().top + TAB_HEADER_HEIGHT - COLLAPSE + Spacing.three;
  const colors = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const c = collectionByKey(collectionKey);
  const section = c?.sections.find((s) => s.n === book);
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; items: Hadith[] }>({
    status: 'loading',
    items: [],
  });
  const [attempt, setAttempt] = useState(0);
  const { share, host: shareHost } = useShareImage();

  useEffect(() => {
    let live = true;
    loadHadithBook(collectionKey, book).then(
      (items) => live && setState({ status: 'ready', items }),
      () => live && setState({ status: 'error', items: [] }),
    );
    return () => {
      live = false;
    };
  }, [collectionKey, book, attempt]);

  // Bring the hadith that was asked for into view once the book has loaded.
  useEffect(() => {
    if (state.status !== 'ready' || focus === undefined) return;
    const index = state.items.findIndex((h) => h.number === focus);
    if (index < 0) return;
    const timer = setTimeout(() => listRef.current?.scrollToIndex({ index, viewOffset: headerSpace, animated: false }), 50);
    return () => clearTimeout(timer);
  }, [state, focus, headerSpace]);

  if (!c || !section) return null;
  return (
    <>
      {state.status === 'ready' ? (
        <ToolList
          title={c.name}
          subtitle={section.title}
          ListHeaderComponent={
            <ThemedText type="subtitle" style={styles.bookHeading}>
              {section.title}
            </ThemedText>
          }
          contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing.six }]}
          listRef={listRef}
          data={state.items}
          keyExtractor={(h) => String(h.number)}
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            // Rows vary in height: jump near it, then try again once they've been measured.
            listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
            setTimeout(() => listRef.current?.scrollToIndex({ index, viewOffset: headerSpace, animated: false }), 120);
          }}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
          renderItem={({ item }) => (
            <Panel style={item.number === focus ? { borderColor: colors.accent, borderWidth: 1 } : undefined}>
              <View style={styles.hadithHead}>
                <ThemedText type="small" themeColor="textSecondary">
                  {c.name} {item.ref}
                </ThemedText>
                <Pressable
                  onPress={() => share({ arabic: item.ar, translation: item.en, reference: `${c.name} ${item.ref}` })}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={t('audio.hadith.share')}>
                  <Icon name="share" size={18} color={colors.textSecondary} />
                </Pressable>
              </View>
              {item.ar ? <ThemedText style={[styles.hadithAr, { color: colors.pageText }]}>{item.ar}</ThemedText> : null}
              {item.en ? <ThemedText style={[styles.hadithEn, { color: colors.translationText }]}>{item.en}</ThemedText> : null}
              {item.grades.length ? (
                <View style={[styles.grade, { borderColor: colors.border }]}>
                  <ThemedText style={styles.gradeText}>{t('audio.hadith.grade', { grade: item.grades.join(' · ') })}</ThemedText>
                </View>
              ) : null}
            </Panel>
          )}
        />
      ) : (
        <ToolScroll title={c.name} subtitle={section.title} contentStyle={styles.center}>
          {state.status === 'loading' ? (
            <Loader color={colors.accent} />
          ) : (
            <Pressable
              onPress={() => {
                setState({ status: 'loading', items: [] });
                setAttempt((a) => a + 1);
              }}
              accessibilityRole="button"
              style={styles.retry}>
              <ThemedText themeColor="textSecondary" style={styles.centerText}>
                {t('audio.hadith.offline')}
              </ThemedText>
            </Pressable>
          )}
        </ToolScroll>
      )}
      {shareHost}
    </>
  );
}

// ---- Tafsir --------------------------------------------------------------------------------

export function TafsirBookScreen({ id }: { id: TafsirId }) {
  const db = useSQLiteContext();
  const { t } = useT();
  const tafsir = TAFSIRS.find((tf) => tf.id === id);
  const surahs = useMemo(() => getSurahs(db), [db]);
  return (
    <>
      <ToolList
        title={tafsir?.name ?? t('audio.tafsir.title')}
        subtitle={tafsir?.language === 'ar' ? t('audio.tafsir.arabicChoose') : t('audio.tafsir.englishChoose')}
        contentContainerStyle={styles.list}
        data={surahs}
        keyExtractor={(s) => String(s.number)}
        renderItem={({ item: s, index }) => (
          <ListRow
            title={`${s.number}. ${s.name}`}
            subtitle={t('audio.surah.meta', { meaning: s.meaning, n: s.verses })}
            trailing={<ThemedText style={styles.arabicName}>{s.nameArabic}</ThemedText>}
            onPress={() =>
              router.push({ pathname: '/tafsir/[id]/[surah]', params: { id: String(id), surah: String(s.number) } })
            }
            last={index === surahs.length - 1}
          />
        )}
      />
    </>
  );
}

type TafsirItem = { key: string; html: string };

export function TafsirSurahScreen({ id, surah }: { id: TafsirId; surah: number }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const info = useMemo(() => getSurahs(db)[surah - 1], [db, surah]);
  const tafsir = TAFSIRS.find((tf) => tf.id === id);
  const [items, setItems] = useState<TafsirItem[]>([]);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'loading' | 'idle' | 'done' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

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
  const arabic = tafsir?.language === 'ar';

  return (
    <>
      <ToolList
        title={info.name}
        subtitle={tafsir?.name}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing.six }]}
        data={items}
        keyExtractor={(it) => it.key}
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
        renderItem={({ item }) => {
          const blocks = parseTafsirHtml(item.html);
          return (
            <Panel>
              <ThemedText type="small" themeColor="textSecondary">
                {item.key}
              </ThemedText>
              <ThemedText style={[styles.verseAr, { color: colors.pageText }]}>{verseText(item.key)}</ThemedText>
              {blocks.length ? (
                blocks.map((b, i) => (
                  <ThemedText
                    key={i}
                    type={b.type === 'heading' ? 'smallBold' : 'default'}
                    style={[
                      b.type === 'text' && styles.tafsirText,
                      (b.arabic || arabic) && styles.tafsirAr,
                      b.type === 'heading' && { color: colors.text },
                    ]}>
                    {b.text}
                  </ThemedText>
                ))
              ) : (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('audio.tafsir.withNeighbours')}
                </ThemedText>
              )}
            </Panel>
          );
        }}
        ListFooterComponent={
          status === 'loading' ? (
            <Loader color={colors.accent} style={styles.footer} />
          ) : status === 'error' ? (
            <Pressable
              onPress={() => {
                setStatus('loading');
                setAttempt((a) => a + 1);
              }}
              accessibilityRole="button"
              style={styles.footer}>
              <ThemedText themeColor="textSecondary" style={styles.centerText}>
                {t('audio.tafsir.offline')}
              </ThemedText>
            </Pressable>
          ) : null
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  bookHeading: {
    marginBottom: Spacing.three,
  },
  arabicName: {
    fontSize: 15,
    lineHeight: 26,
  },
  bigArabic: {
    fontSize: 28,
    lineHeight: 50,
    textAlign: 'center',
  },
  grade: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: 2,
  },
  gradeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: 500,
  },
  list: {
    paddingHorizontal: Spacing.edge,
    paddingTop: Spacing.three,
  },
  hadithHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hadithAr: {
    fontSize: 20,
    lineHeight: 38,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  hadithEn: {
    fontSize: 15,
    lineHeight: 24,
    fontWeight: 400,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  retry: {
    padding: Spacing.five,
    borderRadius: Radius.md,
  },
  verseAr: {
    fontSize: 22,
    lineHeight: 42,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  tafsirText: {
    fontSize: 16,
    lineHeight: 26,
    fontWeight: 400,
  },
  tafsirAr: {
    fontFamily: undefined,
    fontSize: 18,
    lineHeight: 32,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  footer: {
    paddingVertical: Spacing.five,
  },
});
