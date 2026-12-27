import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { appAlert } from '@/components/app-dialog';
import { Loader } from '@/components/loader';
import { playerState, playSurah } from '@/audio/player';
import { preferredReciterId, resolveReciter, type Reciter } from '@/audio/reciters';
import {
  activeDownloads,
  deleteReciterDownloads,
  deleteSurah,
  downloadedBytes,
  downloadedSurahs,
  downloadSurah,
  downloadsVersion,
} from '@/audio/tracks';
import { ThemedText } from '@/components/themed-text';
import { ToolList, ToolScroll } from '@/components/tool-layout';
import { Radius, Spacing } from '@/constants/theme';
import { getSurahs, type Surah } from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { t as translateNow, useT } from '@/i18n';
import { Avatar } from '@/screens/audio';

const formatMb = (bytes: number) => translateNow('audio.reciter.mb', { n: (bytes / 1_048_576).toFixed(bytes > 100 * 1_048_576 ? 0 : 1) });

/** One reciter: every surah they recorded, to play or keep offline. */
export function ReciterScreen({ id }: { id: string }) {
  const colors = useTheme();
  const { t } = useT();
  const [reciter, setReciter] = useState<Reciter | null>(null);
  useEffect(() => {
    let live = true;
    resolveReciter(id).then((r) => live && setReciter(r));
    return () => {
      live = false;
    };
  }, [id]);

  return (
    <>
      {reciter ? (
        <ReciterBody reciter={reciter} />
      ) : (
        <ToolScroll title={t('audio.reciter.title')} contentStyle={styles.center}>
          <Loader color={colors.accent} />
        </ToolScroll>
      )}
    </>
  );
}

function ReciterBody({ reciter }: { reciter: Reciter }) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const preferred = preferredReciterId.useValue();
  const player = playerState.useValue();
  const version = downloadsVersion.useValue();
  const active = activeDownloads.useValue();

  const surahs = useMemo(() => {
    const all = getSurahs(db);
    return reciter.surahs ? all.filter((s) => reciter.surahs!.includes(s.number)) : all;
  }, [db, reciter]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read after downloads change
  const saved = useMemo(() => new Set(downloadedSurahs(reciter.id)), [reciter.id, version]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const bytes = useMemo(() => downloadedBytes(reciter.id), [reciter.id, version]);
  const isDefault = preferred === reciter.id;

  const download = (s: Surah) =>
    downloadSurah(reciter, s.number).catch(() =>
      appAlert(t('audio.reciter.downloadFailed'), t('audio.reciter.downloadFailedBody', { surah: s.name })),
    );

  const remove = (s: Surah) =>
    appAlert(t('audio.reciter.removeTitle'), t('audio.reciter.removeBody', { surah: s.name, reciter: reciter.name }), [
      { text: t('audio.cancel'), style: 'cancel' },
      { text: t('audio.reciter.remove'), style: 'destructive', onPress: () => deleteSurah(reciter.id, s.number) },
    ]);

  const removeAll = () =>
    appAlert(t('audio.reciter.removeAllTitle'), t('audio.reciter.removeAllBody', { size: formatMb(bytes), reciter: reciter.name }), [
      { text: t('audio.cancel'), style: 'cancel' },
      { text: t('audio.reciter.removeAll'), style: 'destructive', onPress: () => deleteReciterDownloads(reciter.id) },
    ]);

  const header = (
    <View style={styles.header}>
      <Avatar name={reciter.name} size={64} />
      {reciter.timed ? (
        <ThemedText type="small" themeColor="textSecondary">
          {t('audio.reciter.followsAlong')}
        </ThemedText>
      ) : null}
      <View style={styles.headerActions}>
        <Pressable
          onPress={() => preferredReciterId.set(reciter.id)}
          disabled={isDefault}
          accessibilityRole="button"
          style={[
            styles.pill,
            { borderColor: isDefault ? colors.accent : colors.border },
            isDefault && { backgroundColor: colors.accent },
          ]}>
          {isDefault ? <Icon name="check" size={16} color={colors.onAccent} /> : null}
          <ThemedText type="small" themeColor={isDefault ? 'onAccent' : 'text'} style={styles.pillLabel}>
            {isDefault ? t('audio.reciter.default') : t('audio.reciter.makeDefault')}
          </ThemedText>
        </Pressable>
        {saved.size ? (
          <Pressable
            onPress={removeAll}
            accessibilityRole="button"
            style={[styles.pill, { borderColor: colors.border }]}>
            <Icon name="close" size={14} color={colors.text} />
            <ThemedText type="small" style={styles.pillLabel}>
              {t('audio.reciter.saved', { n: saved.size, size: formatMb(bytes) })}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  return (
    <ToolList
      title={reciter.name}
      subtitle={reciter.style}
      contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + Spacing.six }]}
      data={surahs}
      keyExtractor={(s) => String(s.number)}
      ListHeaderComponent={header}
      renderItem={({ item: s, index }) => {
        const current = player.reciter?.id === reciter.id && player.surah === s.number;
        const busy = active.has(`${reciter.id}/${s.number}`);
        const isSaved = saved.has(s.number);
        return (
          <Pressable
            onPress={() => {
              playSurah(reciter, s.number);
              router.push('/player');
            }}
            accessibilityRole="button"
            accessibilityLabel={t('audio.reciter.playSurah', { surah: s.name })}
            style={[
              styles.row,
              index < surahs.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider },
            ]}>
            <View
              style={[
                styles.number,
                { borderColor: current ? colors.accent : colors.border },
                current && { backgroundColor: colors.accent },
              ]}>
              {current && player.status === 'playing' ? (
                <Icon name="play" size={12} color={colors.onAccent} />
              ) : (
                <ThemedText type="small" themeColor={current ? 'onAccent' : 'text'} style={styles.numberLabel}>
                  {s.number}
                </ThemedText>
              )}
            </View>
            <View style={styles.rowText}>
              <ThemedText style={[styles.rowTitle, current && styles.rowTitleCurrent]}>{s.name}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('audio.surah.meta', { meaning: s.meaning, n: s.verses })}
              </ThemedText>
            </View>
            <ThemedText style={styles.arabic}>{s.nameArabic}</ThemedText>
            <Pressable
              onPress={() => (isSaved ? remove(s) : download(s))}
              disabled={busy}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? t('audio.reciter.removeDownloadOf', { surah: s.name }) : t('audio.reciter.download', { surah: s.name })}
              style={styles.download}>
              {busy ? (
                <Loader size={22} color={colors.text} />
              ) : (
                <Icon name={isSaved ? 'check' : 'download'} size={20} color={isSaved ? colors.text : colors.textSecondary} />
              )}
            </Pressable>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: Spacing.edge,
  },
  header: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  headerText: {
    alignItems: 'center',
    gap: Spacing.half,
  },
  centerText: {
    textAlign: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.three,
    minHeight: 36,
  },
  pillLabel: {
    fontWeight: 500,
  },
  numberLabel: {
    fontSize: 12,
    fontWeight: 500,
  },
  rowTitle: {
    fontSize: 16,
    lineHeight: 22,
  },
  rowTitleCurrent: {
    fontWeight: 600,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 64,
    paddingVertical: Spacing.two,
  },
  number: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: Spacing.half,
  },
  arabic: {
    fontSize: 20,
    lineHeight: 32,
  },
  download: {
    width: 28,
    alignItems: 'center',
  },
});
