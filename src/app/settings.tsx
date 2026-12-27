import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

import { findReciter, preferredReciterId } from '@/audio/reciters';
import { allDownloadedBytes, deleteAllDownloads, downloadsVersion } from '@/audio/tracks';
import { appAlert } from '@/components/app-dialog';
import { Icon } from '@/components/icon';
import { LanguageList } from '@/components/language-list';
import { ListRow, SectionLabel } from '@/components/list-row';
import { MushafDownloadRow } from '@/components/mushaf-download';
import { ThemedText } from '@/components/themed-text';
import { ToolScroll } from '@/components/tool-layout';
import { Segmented, Txt, Type } from '@/components/ui';
import { preferredTafsir, TAFSIRS } from '@/data/tafsir';
import { clearTextCache, textCacheStats } from '@/data/user-db';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGE_INFO, useT, type Key } from '@/i18n';
import { onboardingDone } from '@/utils/onboarding';
import { SEASON_PREVIEWS, seasonPreview } from '@/utils/season';
import {
  getAppearancePreference,
  setAppearancePreference,
  subscribeAppearance,
  type AppearancePreference,
} from '@/utils/appearance';
import { goBack } from '@/utils/navigation';

const OPTIONS: readonly { value: AppearancePreference; titleKey: Key; subtitleKey: Key }[] = [
  { value: 'dark', titleKey: 'common.settings.dark.title', subtitleKey: 'common.settings.dark.subtitle' },
  { value: 'light', titleKey: 'common.settings.light.title', subtitleKey: 'common.settings.light.subtitle' },
  { value: 'system', titleKey: 'common.settings.system.title', subtitleKey: 'common.settings.system.subtitle' },
];

export default function SettingsScreen() {
  const preview = seasonPreview.useValue();
  const colors = useTheme();
  const { t, tag, rtl, lang } = useT();
  const [languagesOpen, setLanguagesOpen] = useState(false);
  const mb = (bytes: number) => {
    if (!bytes) return t('common.none');
    const digits = bytes > 100 * 1_048_576 ? 0 : 1;
    const n = (bytes / 1_048_576).toLocaleString(tag, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return t('common.mb', { n });
  };
  const preference = useSyncExternalStore(subscribeAppearance, getAppearancePreference);
  const reciterId = preferredReciterId.useValue();
  const tafsirId = preferredTafsir.useValue();
  const dlVersion = downloadsVersion.useValue();
  const [cacheVersion, setCacheVersion] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-measure after changes
  const audioBytes = useMemo(() => allDownloadedBytes(), [dlVersion]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cache = useMemo(() => textCacheStats(), [cacheVersion]);
  const reciter = findReciter(reciterId);
  const tafsir = TAFSIRS.find((x) => x.id === tafsirId);
  const chevron = <Icon name={rtl ? 'back' : 'forward'} size={16} color={colors.textTertiary} />;
  /** A row's current value in grey, then the chevron (the design's settings rows). */
  const value = (text: string | null, action?: boolean) => (
    <View style={styles.value}>
      {text ? (
        <ThemedText themeColor={action ? 'text' : 'textSecondary'} numberOfLines={1} style={[Type.small, action && styles.action]}>
          {text}
        </ThemedText>
      ) : null}
      {action ? null : chevron}
    </View>
  );

  return (
    <ToolScroll title={t('common.settings.title')} subtitle={t('common.settings.subtitle')} leading="close">
      <View>
        <SectionLabel>{t('common.settings.appearance')}</SectionLabel>
        <View style={styles.segmented}>
          <Segmented
            height={38}
            options={OPTIONS.map((o) => ({ value: o.value, label: t(o.titleKey) }))}
            value={preference}
            onChange={setAppearancePreference}
          />
        </View>
        <Txt kind="caption" muted style={styles.hint}>
          {t(OPTIONS.find((o) => o.value === preference)?.subtitleKey ?? 'common.settings.system.subtitle')}
        </Txt>
      </View>

      {/* The app's language, which also sets notifications and the Quran's translation. */}
      <View>
        <SectionLabel>{t('common.settings.language')}</SectionLabel>
        <ListRow
          title={t('common.settings.language')}
          trailing={value(LANGUAGE_INFO[lang].name)}
          onPress={() => setLanguagesOpen((o) => !o)}
          last={languagesOpen}
        />
        {languagesOpen ? <LanguageList /> : null}
      </View>

      <View>
        <SectionLabel>{t('common.settings.reading')}</SectionLabel>
        <ListRow
          title={t('common.settings.quranReading.title')}
          subtitle={t('common.settings.quranReading.subtitle')}
          trailing={value(null)}
          onPress={() => router.push('/reading-settings')}
        />
        <ListRow
          title={t('common.settings.reciter.title')}
          subtitle={reciter ? `${reciter.name} · ${reciter.style}` : t('common.settings.reciter.choose')}
          trailing={value(null)}
          onPress={() => {
            goBack();
            router.navigate('/audio');
          }}
        />
        <ListRow
          title={t('common.settings.tafsir.title')}
          subtitle={t('common.settings.tafsir.subtitle', { name: tafsir?.name ?? '' })}
          last
        />
      </View>

      <View>
        <SectionLabel>{t('common.settings.storage')}</SectionLabel>
        <MushafDownloadRow />
        <ListRow
          title={t('common.settings.audio.title')}
          subtitle={mb(audioBytes)}
          trailing={audioBytes ? value(t('common.remove'), true) : undefined}
          onPress={
            audioBytes
              ? () =>
                  appAlert(t('common.settings.audio.confirmTitle'), t('common.settings.audio.confirmBody', { size: mb(audioBytes) }), [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('common.remove'), style: 'destructive', onPress: deleteAllDownloads },
                  ])
              : undefined
          }
        />
        <ListRow
          title={t('common.settings.texts.title')}
          subtitle={
            cache.items
              ? t('common.settings.texts.subtitle', { n: cache.items.toLocaleString(tag), size: mb(cache.bytes) })
              : t('common.none')
          }
          trailing={cache.items ? value(t('common.clear'), true) : undefined}
          onPress={
            cache.items
              ? () =>
                  appAlert(t('common.settings.texts.confirmTitle'), t('common.settings.texts.confirmBody'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    {
                      text: t('common.clear'),
                      style: 'destructive',
                      onPress: () => {
                        clearTextCache();
                        setCacheVersion((v) => v + 1);
                      },
                    },
                  ])
              : undefined
          }
          last
        />
      </View>

      <View>
        <SectionLabel>{t('common.settings.about')}</SectionLabel>
        {__DEV__ ? (
          <ListRow
            title={t('common.settings.season.title')}
            subtitle={t('common.settings.season.subtitle', { season: preview })}
            onPress={() =>
              seasonPreview.set(SEASON_PREVIEWS[(SEASON_PREVIEWS.indexOf(preview) + 1) % SEASON_PREVIEWS.length])
            }
          />
        ) : null}
        <ListRow
          title={t('common.settings.tour')}
          trailing={value(null)}
          onPress={() => {
            goBack();
            onboardingDone.set(false);
          }}
        />
        <ListRow title={t('common.settings.credits')} trailing={value(null)} onPress={() => router.push('/credits')} />
        <ListRow
          title="Rattil Quran"
          subtitle={`${t('common.settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })} · رتّل القرآن ترتيلا (73:4)`}
          last
        />
      </View>
    </ToolScroll>
  );
}

const styles = StyleSheet.create({
  segmented: { marginTop: 8 },
  hint: { marginTop: 8 },
  value: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 180 },
  action: { fontWeight: '600' },
});
