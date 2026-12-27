import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { ListRow } from '@/components/list-row';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { downloadWholeMushaf, mushafDownload, pagesOnDevice, pauseWholeMushaf } from '@/utils/page-fonts';

const APPROX_MB = 200;

function useOffline() {
  const progress = mushafDownload.useValue();
  // Count files on disk only when a run starts or ends, never per page (that's 604 file checks).
  const onDevice = useMemo(() => (progress.state === 'running' ? 0 : pagesOnDevice()), [progress.state]);
  const count = progress.state === 'running' ? progress.done : onDevice;
  return { progress, count, complete: count >= progress.total };
}

const ProgressBar = ({ fraction }: { fraction: number }) => {
  const colors = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: colors.border }]}>
      <View style={[styles.fill, { width: `${Math.round(fraction * 100)}%`, backgroundColor: colors.accent }]} />
    </View>
  );
};

/** Settings row: how much of the mushaf works offline, with download / pause. */
export function MushafDownloadRow() {
  const { progress, count, complete } = useOffline();
  const { t, tag } = useT();
  const running = progress.state === 'running';
  const n = { count: count.toLocaleString(tag), total: progress.total.toLocaleString(tag) };
  return (
    <View>
      <ListRow
        title={t('common.mushaf.title')}
        subtitle={
          complete
            ? t('common.mushaf.complete')
            : running
              ? t('common.mushaf.downloading', n)
              : t(progress.state === 'error' ? 'common.mushaf.pagesPaused' : 'common.mushaf.pages', n)
        }
        trailing={
          complete ? undefined : (
            <ThemedText type="smallBold" style={styles.action}>
              {running
                ? t('common.pause')
                : count > 2
                  ? t('common.mushaf.resume')
                  : t('common.mushaf.getAll', { size: APPROX_MB.toLocaleString(tag) })}
            </ThemedText>
          )
        }
        onPress={complete ? undefined : running ? pauseWholeMushaf : () => downloadWholeMushaf()}
        last={complete || !running}
      />
      {running ? <ProgressBar fraction={count / progress.total} /> : null}
    </View>
  );
}

/** Quran tab: a quiet progress line while the mushaf downloads in the background (hidden once done). */
export function MushafDownloadProgress() {
  const colors = useTheme();
  const { t, tag } = useT();
  const { progress, count, complete } = useOffline();
  if (complete || (progress.state !== 'running' && progress.state !== 'error')) return null;
  const paused = progress.state === 'error';
  return (
    <View style={[styles.card, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
      <View style={styles.cardHead}>
        <MaterialCommunityIcons
          name={paused ? 'cloud-off-outline' : 'download-circle-outline'}
          size={20}
          color={colors.text}
        />
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          {t(paused ? 'common.mushaf.progressPaused' : 'common.mushaf.progress', {
            count: count.toLocaleString(tag),
            total: progress.total.toLocaleString(tag),
          })}
        </ThemedText>
      </View>
      <ProgressBar fraction={count / progress.total} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  track: {
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: Spacing.two,
  },
  fill: {
    height: 3,
  },
  action: {
    textDecorationLine: 'underline',
  },
  card: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
