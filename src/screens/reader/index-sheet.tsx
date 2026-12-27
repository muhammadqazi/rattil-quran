import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { FlatList, Modal, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ListRow } from '@/components/list-row';
import { ThemedText } from '@/components/themed-text';
import { IconButton, Segmented, Type } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { getJuzStarts, getPageSummary, getSurahs, getVerse } from '@/data/quran-db';
import { getNotes, useNotesVersion } from '@/data/user-db';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Key } from '@/i18n';
import { bookmarks } from '@/utils/reader-prefs';

type Tab = 'surahs' | 'juz' | 'bookmarks' | 'notes';

const TABS: readonly { key: Tab; labelKey: Key }[] = [
  { key: 'surahs', labelKey: 'reader.tab.surahs' },
  { key: 'juz', labelKey: 'reader.tab.juz' },
  { key: 'bookmarks', labelKey: 'reader.tab.bookmarks' },
  { key: 'notes', labelKey: 'reader.tab.notes' },
];

const ROW_HEIGHT = 64;

/** Native sheet listing surahs, juz and bookmarks; choosing one turns the reader to that page. */
export function IndexSheet({
  visible,
  currentPage,
  onClose,
  onSelectPage,
}: {
  visible: boolean;
  currentPage: number;
  onClose: () => void;
  onSelectPage: (page: number) => void;
}) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const [tab, setTab] = useState<Tab>('surahs');
  const surahs = useMemo(() => getSurahs(db), [db]);
  const juzs = useMemo(() => getJuzStarts(db), [db]);
  const saved = bookmarks.useValue();
  const notesVersion = useNotesVersion();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read when a note changes
  const notes = useMemo(() => getNotes(), [notesVersion]);
  const currentSurah = useMemo(() => getPageSummary(db, currentPage).surah.number, [db, currentPage]);

  const choose = (page: number) => {
    onSelectPage(page);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <ThemedText accessibilityRole="header" style={Type.title}>
            {t('reader.index.title')}
          </ThemedText>
          <IconButton icon="close" size={20} label={t('reader.index.close')} onPress={onClose} />
        </View>

        <View style={styles.segments}>
          <Segmented options={TABS.map((o) => ({ value: o.key, label: t(o.labelKey) }))} value={tab} onChange={setTab} />
        </View>

        {tab === 'surahs' ? (
          <FlatList
            showsVerticalScrollIndicator={false}
            data={surahs}
            keyExtractor={(s) => String(s.number)}
            initialScrollIndex={Math.max(currentSurah - 3, 0)}
            getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <View style={{ height: ROW_HEIGHT }}>
                <ListRow
                  title={item.name}
                  subtitle={t('reader.index.surahSubtitle', {
                    place: t(item.revelation === 'makkah' ? 'reader.meccan' : 'reader.medinan'),
                    verses: item.verses,
                    page: item.pageStart,
                  })}
                  leading={<Badge value={item.number} active={item.number === currentSurah} />}
                  trailing={<ThemedText style={styles.arabic}>{item.nameArabic}</ThemedText>}
                  onPress={() => choose(item.pageStart)}
                />
              </View>
            )}
          />
        ) : tab === 'juz' ? (
          <FlatList
            showsVerticalScrollIndicator={false}
            data={juzs}
            keyExtractor={(j) => String(j.juz)}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <ListRow
                title={t('reader.juz', { n: item.juz })}
                subtitle={t('reader.index.juzSubtitle', { surah: item.surahName, verse: item.verseKey, page: item.page })}
                leading={<Badge value={item.juz} active={false} />}
                onPress={() => choose(item.page)}
              />
            )}
          />
        ) : tab === 'notes' ? (
          notes.length ? (
            <FlatList
              showsVerticalScrollIndicator={false}
              data={notes}
              keyExtractor={(n) => n.verseKey}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => {
                const v = getVerse(db, item.verseKey);
                return (
                  <ListRow
                    title={`${v.surah.name} ${item.verseKey}`}
                    subtitle={item.text}
                    leading={<Icon name="type" size={20} color={colors.text} />}
                    onPress={() => choose(v.page)}
                  />
                );
              }}
            />
          ) : (
            <View style={styles.empty}>
              <Icon name="type" size={28} color={colors.textSecondary} />
              <ThemedText themeColor="textSecondary" style={styles.emptyText}>
                {t('reader.index.noNotes')}
              </ThemedText>
            </View>
          )
        ) : saved.length ? (
          <FlatList
            showsVerticalScrollIndicator={false}
            data={saved}
            keyExtractor={(p) => String(p)}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              const s = getPageSummary(db, item);
              return (
                <ListRow
                  title={t('reader.page', { n: item })}
                  subtitle={t('reader.index.pageSubtitle', { surah: s.surah.name, juz: s.juz })}
                  leading={<Icon name="bookmark" filled size={20} color={colors.text} />}
                  onPress={() => choose(item)}
                />
              );
            }}
          />
        ) : (
          <View style={styles.empty}>
            <Icon name="bookmark" size={28} color={colors.textSecondary} />
            <ThemedText themeColor="textSecondary" style={styles.emptyText}>
              {t('reader.index.noBookmarks')}
            </ThemedText>
          </View>
        )}
      </View>
    </Modal>
  );
}

function Badge({ value, active }: { value: number; active: boolean }) {
  const colors = useTheme();
  return (
    <View style={[styles.badge, { borderColor: active ? colors.text : colors.border }, active && { backgroundColor: colors.text }]}>
      <ThemedText type="small" style={[styles.badgeText, { color: active ? colors.background : colors.text }]}>
        {value}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flex: 1,
    paddingTop: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingStart: Spacing.edge,
    paddingEnd: 10,
    marginBottom: Spacing.three,
  },
  segments: {
    marginHorizontal: Spacing.edge,
    marginBottom: Spacing.two,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: 500,
  },
  list: {
    paddingHorizontal: Spacing.edge,
    paddingBottom: Spacing.six,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arabic: {
    fontSize: 20,
    lineHeight: 32,
    marginStart: Spacing.two,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.five,
  },
  emptyText: {
    textAlign: 'center',
  },
});
