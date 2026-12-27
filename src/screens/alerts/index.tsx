import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ListRow, SectionLabel } from '@/components/list-row';
import { SoundPicker } from '@/components/sound-picker';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Toggle } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Key } from '@/i18n';
import { place } from '@/tools/location';
import { formatClock, prayerName, SALAH } from '@/tools/prayer';
import { enableWithPermission } from '@/screens/tools/prayer';
import {
  canScheduleExactAlarms,
  ensureNotificationPermission,
  prayerAlertSound,
  reminderSettings,
  rescheduleReminders,
  upcomingAlerts,
  type DailyReminder,
  type ReminderSettings,
} from '@/tools/reminders';

import { prayerCountdown } from '@/widgets/sync';

import { openExactAlarmSettings } from '../../../modules/exact-alarms';

type DailyKey = 'morningAthkar' | 'eveningAthkar' | 'dailyVerse' | 'khatmah' | 'kahf';

/** Titles are keys, translated at render; an Arabic subtitle stays as it is. */
const DAILY: { key: DailyKey; titleKey: Key; subtitleKey?: Key; subtitleAr?: string }[] = [
  { key: 'morningAthkar', titleKey: 'prayer.alerts.daily.morningAthkar', subtitleAr: 'أذكار الصباح' },
  { key: 'eveningAthkar', titleKey: 'prayer.alerts.daily.eveningAthkar', subtitleAr: 'أذكار المساء' },
  {
    key: 'dailyVerse',
    titleKey: 'prayer.alerts.daily.dailyVerse',
    subtitleKey: 'prayer.alerts.daily.dailyVerse.subtitle',
  },
  { key: 'khatmah', titleKey: 'prayer.alerts.daily.khatmah', subtitleKey: 'prayer.alerts.daily.khatmah.subtitle' },
  { key: 'kahf', titleKey: 'prayer.alerts.daily.kahf', subtitleKey: 'prayer.alerts.daily.kahf.subtitle' },
];

/** A reminder's time of day, in the app's language. */
const formatTime = (r: DailyReminder) => {
  const d = new Date();
  d.setHours(r.hour, r.minute, 0, 0);
  return formatClock(d);
};

/** Android's "Alarms & reminders" permission, refreshed when the reader comes back. */
function useExactAlarms() {
  const [allowed, setAllowed] = useState(() => canScheduleExactAlarms());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      const now = canScheduleExactAlarms();
      setAllowed(now);
      if (now) rescheduleReminders();
    });
    return () => sub.remove();
  }, []);
  return allowed;
}

const whenLabel = (d: Date, t: ReturnType<typeof useT>['t'], tag: string) => {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const day =
    d.toDateString() === today.toDateString()
      ? t('prayer.alerts.today')
      : d.toDateString() === tomorrow.toDateString()
        ? t('prayer.alerts.tomorrow')
        : d.toLocaleDateString(tag, { weekday: 'short', day: 'numeric', month: 'short' });
  return t('prayer.alerts.when', { day, time: formatClock(d) });
};

/**
 * Whether the app may notify (null until asked), refreshed when the reader comes back from
 * Settings. Only an explicit refusal counts as "off".
 */
function usePermission() {
  const [granted, setGranted] = useState<boolean | null>(null);
  useEffect(() => {
    const check = () =>
      // Off only after a refusal the app can't ask again for (Android reports "denied" before the first ask).
      Notifications.getPermissionsAsync().then((p) => setGranted(p.granted ? true : !p.canAskAgain ? false : null));
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, []);
  return [granted, setGranted] as const;
}

/** The Alerts tab: every reminder the app can send, in one place. */
export function AlertsScreen() {
  const colors = useTheme();
  const { t, tag } = useT();
  const s = reminderSettings.useValue();
  const where = place.useValue();
  const [granted, setGranted] = usePermission();
  const [scheduled, setScheduled] = useState<number | null>(null);
  const [testSent, setTestSent] = useState(false);
  const exactAlarms = useExactAlarms();
  const upcoming = upcomingAlerts.useValue();
  const countdown = prayerCountdown.useValue();

  useEffect(() => {
    let live = true;
    Notifications.getAllScheduledNotificationsAsync().then((n) => live && setScheduled(n.length));
    return () => {
      live = false;
    };
  }, [s, granted]);

  const apply = async (fn: (r: ReminderSettings) => ReminderSettings, turningOn: boolean) => {
    if (turningOn) {
      const ok = await ensureNotificationPermission();
      setGranted(ok);
      if (!ok) return;
    }
    reminderSettings.set(fn);
    const n = await rescheduleReminders();
    setScheduled(n);
  };

  const shift = (key: DailyKey, minutes: number) =>
    apply((r) => {
      const total = (((r[key].hour * 60 + r[key].minute + minutes) % 1440) + 1440) % 1440;
      return { ...r, [key]: { ...r[key], hour: Math.floor(total / 60), minute: total % 60 } };
    }, false);

  const prayersOn = SALAH.filter((p) => s.prayers[p]);
  const prayerList = prayersOn.map(prayerName).join(t('prayer.list.separator'));

  return (
    <Screen title={t('prayer.alerts.title')} subtitle={t('prayer.alerts.subtitle')} leading="menu">
      {granted === false ? (
        <Pressable
          onPress={() => Linking.openSettings()}
          accessibilityRole="button"
          style={[styles.banner, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <Icon name="belloff" size={20} color={colors.text} />
          <View style={styles.flex}>
            <ThemedText type="smallBold">{t('prayer.alerts.notifOff.title')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('prayer.alerts.notifOff.body')}
            </ThemedText>
          </View>
          <Icon name="forward" size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}

      {Platform.OS === 'android' && !exactAlarms && SALAH.some((p) => s.prayers[p]) ? (
        <Pressable
          onPress={openExactAlarmSettings}
          accessibilityRole="button"
          style={[styles.banner, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <Icon name="clock" size={20} color={colors.text} />
          <View style={styles.flex}>
            <ThemedText type="smallBold">{t('prayer.alerts.exact.title')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t('prayer.alerts.exact.body')}
            </ThemedText>
          </View>
          <Icon name="forward" size={18} color={colors.textSecondary} />
        </Pressable>
      ) : null}

      <View style={styles.section}>
        <SectionLabel>{t('prayer.alerts.section.prayer')}</SectionLabel>
        <ListRow
          title={t('prayer.alerts.prayerAlerts')}
          subtitle={
            !where
              ? t('prayer.alerts.setLocationFirst')
              : prayersOn.length
                ? s.preAlert
                  ? t('prayer.alerts.prayersEarly', { prayers: prayerList, minutes: s.preAlert })
                  : prayerList
                : t('prayer.alerts.offChoose')
          }
          trailing={<Icon name="forward" size={18} color={colors.textSecondary} />}
          onPress={() => router.push('/prayer')}
        />
        <View style={styles.prayerChips}>
          {SALAH.map((p) => {
            const on = s.prayers[p];
            return (
              <Pressable
                key={p}
                disabled={!where}
                onPress={() =>
                  !on
                    ? enableWithPermission(() => reminderSettings.set((r) => ({ ...r, prayers: { ...r.prayers, [p]: true } })), true)
                    : apply((r) => ({ ...r, prayers: { ...r.prayers, [p]: false } }), false)
                }
                accessibilityRole="switch"
                accessibilityState={{ checked: on, disabled: !where }}
                style={[
                  styles.chip,
                  { borderColor: on ? colors.accent : colors.border },
                  on && { backgroundColor: colors.accent },
                  !where && { opacity: 0.4 },
                ]}>
                <ThemedText type="small" themeColor={on ? 'onAccent' : 'text'} style={styles.chipLabel}>
                  {prayerName(p)}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
        {Platform.OS === 'ios' ? (
          <Pressable
            onPress={() => prayerCountdown.set(!countdown)}
            disabled={!where}
            accessibilityRole="switch"
            accessibilityState={{ checked: countdown, disabled: !where }}
            accessibilityLabel={t('prayer.alerts.countdown.title')}
            style={[styles.row, styles.countdownRow, !where && { opacity: 0.4 }]}>
            <View style={styles.flex}>
              <ThemedText style={styles.rowTitle}>{t('prayer.alerts.countdown.title')}</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {t('prayer.alerts.countdown.body')}
              </ThemedText>
            </View>
            {/* The row is the switch (for taps and screen readers); the toggle only shows its state. */}
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Toggle value={countdown} onChange={(v) => prayerCountdown.set(v)} label={t('prayer.alerts.countdown.title')} />
            </View>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionLabel>{t('prayer.alerts.section.sound')}</SectionLabel>
        <SoundPicker value={s.sound} onChange={(snd) => apply((r) => ({ ...r, sound: snd }), false)} />
      </View>

      <View style={styles.section}>
        <SectionLabel>{t('prayer.alerts.section.daily')}</SectionLabel>
        {DAILY.map((d, i) => {
          const r = s[d.key];
          const title = t(d.titleKey);
          const set = (on: boolean) => apply((x) => ({ ...x, [d.key]: { ...x[d.key], on } }), on);
          return (
            <Pressable
              key={d.key}
              onPress={() => set(!r.on)}
              accessibilityRole="switch"
              accessibilityState={{ checked: r.on }}
              accessibilityLabel={title}
              style={[styles.row, i < DAILY.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
              <View style={styles.flex}>
                <ThemedText style={styles.rowTitle}>{title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {d.subtitleKey ? t(d.subtitleKey) : d.subtitleAr}
                </ThemedText>
                {r.on ? (
                  <View style={styles.timeRow}>
                    <Stepper icon="minus" label={t('prayer.alerts.earlier', { title })} onPress={() => shift(d.key, -15)} />
                    <ThemedText type="smallBold" style={styles.time}>
                      {formatTime(r)}
                    </ThemedText>
                    <Stepper icon="plus" label={t('prayer.alerts.later', { title })} onPress={() => shift(d.key, 15)} />
                  </View>
                ) : null}
              </View>
              <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Toggle value={r.on} onChange={set} label={title} />
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <SectionLabel>{t('prayer.alerts.section.check')}</SectionLabel>
        <ListRow
          title={testSent ? t('prayer.alerts.testSent') : t('prayer.alerts.sendTest')}
          subtitle={
            scheduled === null
              ? undefined
              : t(scheduled === 1 ? 'prayer.alerts.scheduled.one' : 'prayer.alerts.scheduled.other', { n: scheduled })
          }
          onPress={async () => {
            const ok = await ensureNotificationPermission();
            setGranted(ok);
            if (!ok) return;
            await Notifications.scheduleNotificationAsync({
              content: {
                title: 'Rattil Quran',
                body: `${t('prayer.alerts.testBody')}\n\u2067فَاذْكُرُونِي أَذْكُرْكُمْ\u2069`,
                sound: prayerAlertSound(s.sound).sound,
                interruptionLevel: 'timeSensitive',
              },
              trigger: {
                type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
                seconds: 5,
                channelId: prayerAlertSound(s.sound).channelId,
              },
            });
            setTestSent(true);
          }}
          last={!upcoming.alerts.length}
        />
        {upcoming.alerts.length ? (
          <View style={styles.upcoming}>
            {upcoming.prayerDays ? (
              <ThemedText type="small" themeColor="textSecondary">
                {t(upcoming.prayerDays === 1 ? 'prayer.alerts.topUp.one' : 'prayer.alerts.topUp.other', { n: upcoming.prayerDays })}
              </ThemedText>
            ) : null}
            {upcoming.alerts.slice(0, 6).map((a, i) => (
              <View key={`${a.title}-${i}`} style={styles.upcomingRow}>
                <ThemedText type="small" style={styles.flex} numberOfLines={1}>
                  {a.title}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {whenLabel(a.at, t, tag)}
                </ThemedText>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {where ? t('prayer.alerts.footerPlace', { place: where.name }) : t('prayer.alerts.footer')}
      </ThemedText>
    </Screen>
  );
}

/** A small round button that moves a reminder 15 minutes earlier or later. */
function Stepper({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.step, { borderColor: colors.border }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={14} color={colors.text} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rowTitle: { fontSize: 17, lineHeight: 22, fontWeight: 500, letterSpacing: -0.2 },
  step: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  flex: {
    flex: 1,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.three,
  },
  section: {},
  prayerChips: {
    flexDirection: 'row',
    gap: Spacing.one + 2,
    paddingTop: Spacing.three,
  },
  chip: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radius.full,
    minHeight: 36,
    justifyContent: 'center',
  },
  chipLabel: {
    fontWeight: 500,
  },
  countdownRow: {
    marginTop: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  time: {
    minWidth: 76,
    textAlign: 'center',
  },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
  },
  upcoming: {
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  upcomingRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
});
