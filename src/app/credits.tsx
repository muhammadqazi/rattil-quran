import { Linking, StyleSheet, View } from 'react-native';

import { ListRow, SectionLabel } from '@/components/list-row';
import { ThemedText } from '@/components/themed-text';
import { ToolScroll } from '@/components/tool-layout';
import { Spacing } from '@/constants/theme';
import { useT, type Key } from '@/i18n';

/** Every source the app uses, with its terms. Keep in sync with docs/CREDITS.md. Names of people, books and projects stay as they are. */
const credits = (t: (key: Key) => string): { section: string; items: { title: string; detail: string; url?: string }[] }[] => [
  {
    section: t('common.credits.quran'),
    items: [
      {
        title: t('common.credits.fonts'),
        detail: t('common.credits.fonts.detail'),
        url: 'https://quran.foundation',
      },
      { title: t('common.credits.layout'), detail: 'Quran.com API', url: 'https://quran.com' },
      { title: t('common.credits.translation'), detail: t('common.credits.translation.detail') },
    ],
  },
  {
    section: t('common.credits.tafsir'),
    items: [
      {
        title: 'Al-Muyassar, al-Sa‘di, Ibn Kathir, al-Tabari, al-Qurtubi, al-Baghawi; Ibn Kathir (abridged) and Ma‘arif al-Qur’an in English',
        detail: t('common.credits.tafsir.detail'),
        url: 'https://quran.com',
      },
    ],
  },
  {
    section: t('common.credits.recitation'),
    items: [
      { title: t('common.credits.synced'), detail: 'Quran.com and QuranicAudio', url: 'https://quranicaudio.com' },
      { title: t('common.credits.reciters'), detail: 'mp3quran.net', url: 'https://mp3quran.net' },
    ],
  },
  {
    section: t('common.credits.hadith'),
    items: [
      {
        title: t('common.credits.hadithCollections'),
        detail: t('common.credits.hadithCollections.detail'),
        url: 'https://github.com/fawazahmed0/hadith-api',
      },
      { title: 'Hisn al-Muslim', detail: t('common.credits.hisn.detail'), url: 'https://www.hisnmuslim.com' },
      { title: t('common.credits.names'), detail: 'Aladhan API', url: 'https://aladhan.com' },
    ],
  },
  {
    section: t('common.credits.calc'),
    items: [
      { title: t('common.credits.prayer'), detail: t('common.credits.prayer.detail'), url: 'https://github.com/batoulapps/adhan-js' },
      { title: 'Aref Ruqaa', detail: 'Abdullah Aref, SIL Open Font License 1.1', url: 'https://github.com/alif-type/aref-ruqaa' },
      { title: t('common.credits.amiri'), detail: 'The Amiri Project Authors, SIL Open Font License 1.1', url: 'https://github.com/aliftype/amiri' },
    ],
  },
  {
    // Credited here rather than over the map, where the reader asked for less clutter.
    section: t('common.drawer.mosques'),
    items: [
      { title: '© OpenStreetMap contributors', detail: 'ODbL 1.0', url: 'https://www.openstreetmap.org/copyright' },
      { title: '© Overture Maps Foundation', detail: 'CDLA-Permissive-2.0', url: 'https://cdla.dev/permissive-2-0/' },
      { title: 'Wikidata', detail: 'CC0 1.0', url: 'https://www.wikidata.org' },
      { title: 'Ministry of Endowments and Islamic Affairs, Qatar', detail: 'Qatar mosque locations, 2024', url: 'https://www.awqaf.gov.qa' },
      { title: 'OpenFreeMap', detail: 'Map tiles · © OpenMapTiles · OpenStreetMap data', url: 'https://openfreemap.org' },
      { title: 'Wikimedia Commons', detail: 'Mosque photos, each credited to its author and licence', url: 'https://commons.wikimedia.org' },
    ],
  },
];

export default function CreditsScreen() {
  const { t } = useT();
  return (
    <ToolScroll title={t('common.credits.title')} subtitle={t('common.credits.subtitle')} leading="close">
      <ThemedText themeColor="textSecondary">{t('common.credits.intro')}</ThemedText>
      {credits(t).map((group) => (
        <View key={group.section}>
          <SectionLabel>{group.section}</SectionLabel>
          {group.items.map((item, i) => (
            <ListRow
              key={item.title}
              title={item.title}
              subtitle={item.detail}
              onPress={item.url ? () => Linking.openURL(item.url!) : undefined}
              last={i === group.items.length - 1}
            />
          ))}
        </View>
      ))}
      <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
        {t('common.credits.note')}
      </ThemedText>
    </ToolScroll>
  );
}

const styles = StyleSheet.create({
  note: {
    marginTop: Spacing.two,
  },
});
