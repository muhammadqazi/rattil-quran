import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playerState } from '@/audio/player';
import { seerahAvailable, sunnahAvailable } from '@/books/seerah';
import { LogoMark } from '@/components/logo-mark';
import { ThemedText } from '@/components/themed-text';
import { Chip, IconButton, Panel, Txt, Type } from '@/components/ui';
import { FEATURES } from '@/constants/features';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Key } from '@/i18n';
import { formatHijriShort, toHijri } from '@/tools/hijri';
import { khatmah, portion, todayIndex } from '@/tools/khatmah';
import { place } from '@/tools/location';
import { formatClockShort, nextPrayer, prayerName, prayerSettings } from '@/tools/prayer';

type Item = { label: string; meta?: string; href: Href & string };
type MoreChip = { key: Key; href: Href & string; isNew?: boolean; show?: boolean };

/** Full-screen menu (replaces the tab bar and side drawer): big items, then chips for the rest. */
export default function MenuScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useT();
  const now = useNow(60_000);
  const here = place.useValue();
  const settings = prayerSettings.useValue();
  const audio = playerState.useSelect((s) => (s.surah !== null ? (s.reciter?.name ?? null) : null));
  const plan = khatmah.useValue();

  const next = here ? nextPrayer(here, now, settings) : null;
  const items: Item[] = [
    { label: t('menu.home'), meta: formatHijriShort(toHijri(now)), href: '/' },
    { label: t('menu.quran'), meta: '114', href: '/quran' },
    { label: t('menu.audio'), meta: audio ?? undefined, href: '/audio' },
    { label: t('menu.prayer'), meta: next ? `${prayerName(next.name)} ${formatClockShort(next.time)}` : undefined, href: '/prayer' },
    { label: t('menu.mosques'), href: '/mosques' },
    { label: t('menu.qibla'), href: '/qibla' },
    { label: t('menu.alerts'), href: '/alerts' },
    { label: t('menu.settings'), href: '/settings' },
  ];
  const more: MoreChip[] = [
    { key: 'common.drawer.verses', href: '/verses', isNew: true },
    { key: 'common.drawer.athkar', href: '/athkar' },
    { key: 'common.drawer.tasbih', href: '/tasbih' },
    { key: 'common.drawer.names', href: '/names' },
    { key: 'common.drawer.khatmah', href: '/khatmah' },
    { key: 'common.drawer.hadith', href: '/hadith' },
    { key: 'common.drawer.tafsir', href: '/tafsir' },
    // Seerah and His way ﷺ stay out of production builds until reviewed.
    { key: 'common.drawer.seerah', href: '/seerah', isNew: true, show: FEATURES.seerah && seerahAvailable },
    { key: 'common.drawer.sunnah', href: '/sunnah', isNew: true, show: FEATURES.sunnah && sunnahAvailable },
    { key: 'common.drawer.ramadan', href: '/ramadan' },
    { key: 'common.drawer.calendar', href: '/calendar' },
    { key: 'common.drawer.zakat', href: '/zakat' },
  ];

  /** Close the menu, then open the page as a normal screen (not on top of the menu). */
  const open = (href: Href & string) => {
    router.back();
    if (href === '/') router.dismissTo('/');
    else router.navigate(href);
  };

  // Today's khatmah portion, when a plan is running.
  const day = plan ? todayIndex(plan) : -1;
  const today = plan && day >= 0 && day < plan.days ? portion(plan, day) : null;
  const doneDays = plan ? plan.done.length : 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + 8 }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.top}>
          <IconButton icon="close" label={t('menu.close')} size={20} onPress={() => router.back()} />
          <View accessible accessibilityRole="image" accessibilityLabel={t('menu.appName')}>
            <LogoMark height={28} />
          </View>
        </View>

        <View accessibilityRole="menu">
          {items.map((item, i) => (
            <Pressable
              key={item.href}
              accessibilityRole="menuitem"
              onPress={() => open(item.href)}
              style={({ pressed }) => [styles.item, { borderBottomColor: colors.divider }, pressed && { opacity: 0.6 }]}>
              <ThemedText style={[Type.menu, { color: i === 0 ? colors.text : colors.textSecondary }]}>{item.label}</ThemedText>
              {item.meta ? (
                <Txt kind="caption" muted numberOfLines={1} style={styles.meta}>
                  {item.meta}
                </Txt>
              ) : null}
            </Pressable>
          ))}
        </View>

        <View style={{ gap: 12 }}>
          <Txt kind="caption" muted>
            {t('menu.more')}
          </Txt>
          <View style={styles.chips}>
            {more
              .filter((c) => c.show !== false)
              .map((c) => (
                <Chip key={c.href} label={t(c.key)} meta={c.isNew ? t('common.drawer.new') : undefined} onPress={() => open(c.href)} />
              ))}
          </View>
        </View>

        <View style={{ flexGrow: 1 }} />

        {plan ? (
          <Panel onPress={() => open('/khatmah')} style={styles.today} accessibilityLabel={t('menu.today')}>
            <View style={{ gap: 4, flex: 1 }}>
              <Txt kind="label">{t('menu.today')}</Txt>
              {today ? (
                <Txt kind="caption" muted>
                  {t('prayer.khatmah.pages', { from: today.from, to: today.to })}
                </Txt>
              ) : null}
            </View>
            <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {Array.from({ length: Math.min(plan.days, 7) }, (_, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: i < Math.min(doneDays, 7) ? colors.text : colors.border }]} />
              ))}
            </View>
          </Panel>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16, gap: 18 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginStart: -10, height: 44 },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 10, borderBottomWidth: 1, gap: 12 },
  meta: { flexShrink: 1, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  today: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 0 },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
