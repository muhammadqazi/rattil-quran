import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { appAlert } from '@/components/app-dialog';
import { Icon } from '@/components/icon';
import { PillButton, ToolScroll } from '@/components/tool-layout';
import { Chip, IconButton, Panel, Row, Toggle, Txt, Type } from '@/components/ui';
import { ListRow, SectionLabel } from '@/components/list-row';
import { ThemedText } from '@/components/themed-text';
import { Manrope, Radius, Spacing } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { t as tr, useT } from '@/i18n';
import { formatHijri, toHijri } from '@/tools/hijri';
import { CITIES, locateDevice, place, type Place } from '@/tools/location';
import {
  formatClock,
  formatCountdown,
  METHODS,
  methodName,
  nextPrayer,
  prayerName,
  PRAYERS,
  prayerSettings,
  prayerTimesFor,
  resolvedMethod,
  SALAH,
  type MethodKey,
  type PrayerName,
} from '@/tools/prayer';
import {
  askForNotificationsOnce,
  canScheduleExactAlarms,
  ensureNotificationPermission,
  reminderSettings,
  rescheduleReminders,
} from '@/tools/reminders';

import { openExactAlarmSettings } from '../../../modules/exact-alarms';
import { goBack } from '@/utils/navigation';

/**
 * Turns on a reminder after making sure notifications are allowed. Prayer alerts on Android
 * also need "Alarms & reminders", or the system may deliver them up to an hour late.
 */
export async function enableWithPermission(apply: () => void, needsExactTime = false) {
  const ok = await ensureNotificationPermission();
  if (!ok) {
    appAlert(tr('prayer.screen.notifOff.title'), tr('prayer.screen.notifOff.body'));
    return;
  }
  apply();
  rescheduleReminders();
  if (needsExactTime && Platform.OS === 'android' && !canScheduleExactAlarms()) {
    appAlert(
      tr('prayer.screen.onTime.title'),
      tr('prayer.screen.onTime.body'),
      [
        { text: tr('prayer.screen.onTime.notNow'), style: 'cancel' },
        { text: tr('prayer.screen.onTime.allow'), onPress: openExactAlarmSettings },
      ],
    );
  }
}

/** Today's prayer times, the countdown to the next one, and alert toggles. */
export function PrayerScreen() {
  const colors = useTheme();
  const { t, tag } = useT();
  const where = place.useValue();
  const settings = prayerSettings.useValue();
  const reminders = reminderSettings.useValue();
  const now = useNow(30_000);
  const [showMonth, setShowMonth] = useState(false);

  const today = useMemo(() => (where ? prayerTimesFor(where, now, settings) : null), [where, now, settings]);
  if (!where || !today) return <LocationPrompt />;

  const next = nextPrayer(where, now, settings);
  const hijri = toHijri(now);

  const toggle = (p: PrayerName) => {
    const on = !reminders.prayers[p];
    const apply = () => reminderSettings.set((r) => ({ ...r, prayers: { ...r.prayers, [p]: on } }));
    if (on) enableWithPermission(apply, true);
    else {
      apply();
      rescheduleReminders();
    }
  };

  const countdown = formatCountdown(next.time.getTime() - now.getTime());
  const weekday = now.toLocaleDateString(tag, { weekday: 'long' });

  return (
    <ToolScroll
      title={t('tools.prayer.nextIn', { prayer: prayerName(next.name), countdown })}
      subtitle={`${weekday} · ${formatHijri(hijri)}`}
      barTitle={t('prayer.screen.title')}
      leading="menu"
      accessory={<IconButton icon="navigate" size={20} label={t('common.drawer.qibla')} onPress={() => router.push('/qibla')} />}>
      <Pressable
        onPress={() => router.push('/location')}
        accessibilityRole="button"
        accessibilityLabel={`${t('tools.prayer.nextAt', { place: where.name })} ${t('prayer.screen.change')}`}
        style={({ pressed }) => [styles.placeRow, pressed && { opacity: 0.6 }]}>
        <Icon name="pin" size={15} color={colors.textSecondary} />
        <ThemedText themeColor="textSecondary" numberOfLines={1} style={[Type.caption, styles.flexShrink]}>
          {t('tools.prayer.nextAt', { place: where.name })} {t('prayer.screen.change')}
        </ThemedText>
      </Pressable>

      <View style={styles.rows}>
        {PRAYERS.map((p) => {
          const isNext = p === next.name && today[p].toDateString() === next.time.toDateString();
          const past = !isNext && today[p].getTime() < now.getTime();
          const alertable = SALAH.includes(p);
          const on = reminders.prayers[p];
          const ink = past ? colors.textSecondary : colors.text;
          return (
            <View key={p} style={[styles.prayerRow, { borderBottomColor: colors.divider }]} accessible={!alertable} accessibilityLabel={`${prayerName(p)}, ${formatClock(today[p])}`}>
              <View style={styles.prayerName}>
                <ThemedText style={[styles.prayerLabel, { color: ink }]}>{prayerName(p)}</ThemedText>
                {isNext ? (
                  <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                    <ThemedText style={[styles.badgeText, { color: colors.onAccent }]}>{t('tools.prayer.nextBadge')}</ThemedText>
                  </View>
                ) : null}
              </View>
              <ThemedText style={[styles.time, { color: ink }]}>{formatClock(today[p])}</ThemedText>
              {alertable ? (
                <IconButton
                  icon={on ? 'bell' : 'belloff'}
                  size={20}
                  color={on ? ink : colors.textTertiary}
                  label={t('prayer.screen.alertLabel', { prayer: prayerName(p) })}
                  onPress={() => toggle(p)}
                />
              ) : (
                <View style={styles.bellSpace} />
              )}
            </View>
          );
        })}
      </View>

      <View style={styles.group}>
        <SectionLabel>{t('prayer.screen.beforeEach')}</SectionLabel>
        <View style={styles.chips}>
          {([0, 10, 15, 30] as const).map((m) => (
            <Chip
              key={m}
              label={m ? t('prayer.countdown.m', { m }) : t('prayer.screen.off')}
              selected={reminders.preAlert === m}
              onPress={() => {
                reminderSettings.set((r) => ({ ...r, preAlert: m }));
                rescheduleReminders();
              }}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <Panel onPress={() => router.push('/prayer-settings')} style={styles.methodPanel} accessibilityLabel={t('prayer.screen.method')}>
          <View style={styles.flex}>
            <Txt kind="label">{t('prayer.screen.calculation')}</Txt>
            <Txt kind="caption" muted>
              {settings.method === 'auto'
                ? t('prayer.screen.methodAuto', { method: methodName(resolvedMethod(settings, where)) })
                : methodName(settings.method)}
            </Txt>
          </View>
          <Icon name="forward" size={20} color={colors.textSecondary} />
        </Panel>
        <Row
          title={prayerName('asr')}
          meta={settings.hanafiAsr ? t('prayer.screen.asr.hanafi') : t('prayer.screen.asr.standard')}
          trailing={
            <Toggle
              value={settings.hanafiAsr}
              label={t('prayer.screen.asr.hanafi')}
              onChange={(v) => {
                prayerSettings.set((s) => ({ ...s, hanafiAsr: v }));
                rescheduleReminders();
              }}
            />
          }
        />
      </View>

      <PillButton
        variant="secondary"
        label={showMonth ? t('prayer.screen.hideMonth') : t('prayer.screen.showMonth')}
        onPress={() => setShowMonth((v) => !v)}
        style={styles.monthToggle}
      />
      {showMonth ? <MonthTable where={where} /> : null}
    </ToolScroll>
  );
}

function MonthTable({ where }: { where: Place }) {
  const colors = useTheme();
  const { t, tag } = useT();
  const settings = prayerSettings.useValue();
  const rows = useMemo(() => {
    const now = new Date();
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return Array.from({ length: days }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), i + 1, 12);
      return { d, times: prayerTimesFor(where, d, settings), today: d.getDate() === now.getDate() };
    });
  }, [where, settings]);
  const short = (d: Date) => d.toLocaleTimeString(tag, { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, '');

  return (
    <View style={[styles.table, { borderColor: colors.border }]}>
      <View style={styles.tableRow}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.cellDay}>
          {t('prayer.screen.day')}
        </ThemedText>
        {SALAH.map((p) => (
          <ThemedText key={p} type="small" themeColor="textSecondary" style={styles.cell}>
            {prayerName(p)}
          </ThemedText>
        ))}
      </View>
      {rows.map(({ d, times, today }) => (
        <View
          key={d.getDate()}
          style={[styles.tableRow, today && { backgroundColor: colors.surface, borderRadius: Radius.sm }]}>
          <ThemedText type={today ? 'smallBold' : 'small'} style={styles.cellDay}>
            {d.toLocaleDateString(tag, { day: 'numeric' })} {d.toLocaleDateString(tag, { weekday: 'short' })}
          </ThemedText>
          {SALAH.map((p) => (
            <ThemedText key={p} type={today ? 'smallBold' : 'small'} style={styles.cell}>
              {short(times[p])}
            </ThemedText>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Asks for the reader's location, or a city instead. */
export function LocationPrompt() {
  const colors = useTheme();
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const locate = async () => {
    setBusy(true);
    const r = await locateDevice();
    setBusy(false);
    if (r.ok) askForNotificationsOnce();
    if (!r.ok) {
      appAlert(
        r.reason === 'denied' ? t('prayer.location.off') : t('prayer.location.unavailable'),
        t('prayer.location.chooseInstead'),
      );
    }
  };
  return (
    <ToolScroll
      title={t('prayer.screen.title')}
      subtitle={t('prayer.location.promptSubtitle')}
      leading="menu"
      contentStyle={styles.prompt}>
      <Icon name="pin" size={40} color={colors.text} />
      <ThemedText style={[Type.title, styles.center]}>
        {t('prayer.location.where')}
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.center}>
        {t('prayer.location.privacy')}
      </ThemedText>
      <PillButton
        label={busy ? t('prayer.location.finding') : t('prayer.location.useMine')}
        onPress={locate}
        disabled={busy}
        style={styles.primary}
      />
      <PillButton
        variant="secondary"
        label={t('prayer.location.chooseCity')}
        onPress={() => router.push('/location')}
        style={styles.primary}
      />
    </ToolScroll>
  );
}

/** Pick the device location or a city. */
export function LocationScreen() {
  const colors = useTheme();
  const { t } = useT();
  const current = place.useValue();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const q = query.trim().toLowerCase();
  const cities = CITIES.filter((c) => !q || c.name.toLowerCase().includes(q));

  const choose = (p: Place) => {
    place.set(p);
    rescheduleReminders().then(() => askForNotificationsOnce());
    goBack();
  };

  return (
    <ToolScroll title={t('prayer.location.title')} subtitle={t('prayer.location.subtitle')}>
      <ListRow
        title={busy ? t('prayer.location.finding') : t('prayer.location.useCurrent')}
        subtitle={current?.source === 'device' ? t('prayer.location.now', { place: current.name }) : t('prayer.location.mostAccurate')}
        leading={<Icon name="locate" size={22} color={colors.text} />}
        onPress={async () => {
          setBusy(true);
          const r = await locateDevice();
          setBusy(false);
          if (r.ok) {
            rescheduleReminders().then(() => askForNotificationsOnce());
            goBack();
          } else {
            appAlert(t('prayer.location.unavailable'), t('prayer.location.allowOrPick'));
          }
        }}
        last
      />
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name="search" size={18} color={colors.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('prayer.location.search')}
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { color: colors.text }]}
        />
      </View>
      <View>
        {cities.map((c, i) => (
          <ListRow
            key={c.name}
            title={c.name}
            subtitle={c.country ?? undefined}
            trailing={
              current?.source === 'city' && current.name === c.name ? (
                <Icon name="check" size={20} color={colors.text} />
              ) : undefined
            }
            onPress={() => choose(c)}
            last={i === cities.length - 1}
          />
        ))}
      </View>
    </ToolScroll>
  );
}

/** Calculation method and per-prayer minute adjustments. */
export function PrayerSettingsScreen() {
  const colors = useTheme();
  const { t } = useT();
  const settings = prayerSettings.useValue();
  const update = (fn: (s: typeof settings) => typeof settings) => {
    prayerSettings.set(fn);
    rescheduleReminders();
  };
  return (
    <ToolScroll title={t('prayer.settings.title')} subtitle={t('prayer.settings.subtitle')}>
      <View>
        <SectionLabel>{t('prayer.settings.method')}</SectionLabel>
        {(Object.keys(METHODS) as MethodKey[]).map((m, i, all) => (
          <ListRow
            key={m}
            title={methodName(m)}
            trailing={
              settings.method === m ? <Icon name="check" size={20} color={colors.text} /> : undefined
            }
            onPress={() => update((s) => ({ ...s, method: m }))}
            last={i === all.length - 1}
          />
        ))}
      </View>
      <View>
        <SectionLabel>{t('prayer.settings.adjust')}</SectionLabel>
        {PRAYERS.map((p, i) => (
          <ListRow
            key={p}
            title={prayerName(p)}
            trailing={
              <View style={styles.stepper}>
                <StepButton
                  sign="−"
                  label={t('prayer.settings.earlier', { prayer: prayerName(p) })}
                  onPress={() => update((s) => ({ ...s, adjust: { ...s.adjust, [p]: s.adjust[p] - 1 } }))}
                />
                <ThemedText style={styles.stepValue}>
                  {settings.adjust[p] > 0 ? `+${settings.adjust[p]}` : settings.adjust[p]}
                </ThemedText>
                <StepButton
                  sign="+"
                  label={t('prayer.settings.later', { prayer: prayerName(p) })}
                  onPress={() => update((s) => ({ ...s, adjust: { ...s.adjust, [p]: s.adjust[p] + 1 } }))}
                />
              </View>
            }
            last={i === PRAYERS.length - 1}
          />
        ))}
      </View>
    </ToolScroll>
  );
}

/** A small round − / + button for the minute adjustments. */
function StepButton({ sign, label, onPress }: { sign: string; label: string; onPress: () => void }) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.stepButton, { borderColor: colors.border }, pressed && { opacity: 0.6 }]}>
      <ThemedText style={styles.stepSign}>{sign}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepSign: {
    fontSize: 18,
    lineHeight: 22,
    fontWeight: 500,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flex: {
    flex: 1,
    gap: 4,
  },
  flexShrink: {
    flexShrink: 1,
  },
  rows: {
    marginTop: -Spacing.two,
  },
  prayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
  },
  prayerName: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  prayerLabel: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: 600,
    letterSpacing: -0.5,
  },
  badge: {
    height: 22,
    paddingHorizontal: 9,
    borderRadius: 11,
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: 600,
  },
  group: {
    gap: 12,
  },
  methodPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 0,
  },
  nextPanel: {
    borderRadius: Radius.card,
    padding: Spacing.four,
    gap: Spacing.one,
  },
  nextMuted: {
    opacity: 0.7,
  },
  nextName: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 600,
  },
  nextTime: {
    fontSize: 56,
    lineHeight: 64,
    letterSpacing: -1.5,
  },
  dates: {
    marginTop: Spacing.two,
  },
  timetable: {
    borderWidth: 1,
    borderRadius: Radius.card,
    paddingHorizontal: Spacing.three,
  },
  time: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: 500,
    marginEnd: 6,
    fontVariant: ['tabular-nums'],
  },
  timeNext: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 700,
    fontVariant: ['tabular-nums'],
  },
  link: {
    fontWeight: 600,
    textDecorationLine: 'underline',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  bellSpace: {
    width: 44,
    height: 44,
  },
  chips: {
    flexDirection: 'row',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  monthToggle: {
    alignSelf: 'center',
  },
  table: {
    borderWidth: 1,
    borderRadius: Radius.card,
    padding: Spacing.two,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.one,
  },
  cellDay: {
    width: 64,
  },
  cell: {
    flex: 1,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  prompt: {
    alignItems: 'center',
    paddingTop: Spacing.six,
  },
  center: {
    textAlign: 'center',
  },
  primary: {
    alignSelf: 'stretch',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    minHeight: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontFamily: Manrope.regular,
    fontSize: 16,
    paddingVertical: Spacing.two + 2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  stepValue: {
    minWidth: 32,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
});
