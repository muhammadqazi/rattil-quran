import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { appAlert } from '@/components/app-dialog';
import { seerahEpisode } from '@/books/seerah';
import { FEATURES } from '@/constants/features';
import { ThemedText } from '@/components/themed-text';
import { Panel, ToolScroll } from '@/components/tool-layout';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { getJuzStarts } from '@/data/quran-db';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useT } from '@/i18n';
import { formatHijri, toHijri } from '@/tools/hijri';
import { khatmah, portion, startKhatmah, todayIndex } from '@/tools/khatmah';
import { place } from '@/tools/location';
import { prayerSettings } from '@/tools/prayer';
import {
  fastLog,
  hadithOfDay,
  isOddNight,
  isShawwalToday,
  madeUp,
  owedFasts,
  ramadanCalendar,
  seerahNight,
  setFast,
  tonight,
  shawwalLog,
  taraweehLog,
  toggleShawwalToday,
  toggleTaraweeh,
  type RamadanCalendar,
} from '@/tools/ramadan';
import { reminderSettings, rescheduleReminders } from '@/tools/reminders';
import { enableWithPermission } from '@/screens/tools/prayer';
import { FastHero, GroupLabel, LinkRow, MonthGrid, MoonAdjust, SwitchRow, TodayFast } from '@/screens/ramadan/parts';
import { HadithCard } from '@/screens/seerah/blocks';
import { readyPage } from '@/utils/page-fonts';
import { seasonPreview } from '@/utils/season';

const openPage = (page: number) => readyPage(page, 2500).then(() => router.push({ pathname: '/reader', params: { page: String(page) } }));
const dateLabel = (d: Date, tag: string) => d.toLocaleDateString(tag, { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * Ramadan: before it, a countdown and what to prepare; during it, the fast as it runs, the
 * month's record, the Quran, tonight's story and the hadith of the day; after it, Eid and the
 * six days of Shawwal.
 */
export function RamadanScreen() {
  const { t } = useT();
  const now = useNow(60_000);
  const preview = seasonPreview.useValue();
  const cal = ramadanCalendar(now, preview);
  const year = cal.year || toHijri(now).year;
  const s = cal.stage;
  const subtitle =
    s.stage === 'during'
      ? t('ramadan.subtitle.during', { year, day: s.day, total: cal.days.length })
      : s.stage === 'before'
        ? t(s.daysUntil === 1 ? 'ramadan.subtitle.before.one' : 'ramadan.subtitle.before.other', { year, n: s.daysUntil })
        : s.stage === 'eid'
          ? t('ramadan.subtitle.eid', { dua: 'تقبل الله منا ومنكم' })
          : s.stage === 'shawwal'
            ? `${formatHijri(toHijri(now))}`
            : t('ramadan.subtitle.after', { year });

  return (
    <ToolScroll
      title={t('ramadan.title')}
      subtitle={preview === 'none' || preview === 'friday' ? subtitle : t('ramadan.subtitle.preview', { subtitle })}
      leading="menu"
      contentStyle={styles.content}>
      {s.stage === 'during' ? <During cal={cal} day={s.day} /> : s.stage === 'before' ? <Before cal={cal} daysUntil={s.daysUntil} /> : <After cal={cal} eid={s.stage === 'eid'} />}
    </ToolScroll>
  );
}

// ---- During Ramadan ---------------------------------------------------------------------------

function During({ cal, day }: { cal: RamadanCalendar; day: number }) {
  const db = useSQLiteContext();
  const { t } = useT();
  const where = place.useValue();
  const settings = prayerSettings.useValue();
  const log = fastLog.useValue();
  const taraweeh = taraweehLog.useValue();
  const made = madeUp.useValue();
  const juzs = useMemo(() => getJuzStarts(db), [db]);
  const year = cal.year;
  const total = cal.days.length;
  const yearLog = log[String(year)] ?? {};
  const fasted = Object.values(yearLog).filter((x) => x === 'fasted').length;
  const owed = owedFasts(log, made).reduce((n, y) => n + y.owed, 0);
  const hadith = hadithOfDay(day);
  const night = tonight(day, total, where, settings);
  const nightId = seerahNight(night);
  const episode = nightId ? seerahEpisode(nightId) : null;
  const juz = juzs[Math.min(day, 30) - 1];

  return (
    <>
      {where ? (
        <FastHero where={where} settings={settings} day={day} total={total} />
      ) : (
        <LinkRow icon="map-marker-outline" title={t('ramadan.location.title')} subtitle={t('ramadan.location.subtitle')} href="/location" last />
      )}

      <GroupLabel>{t('ramadan.group.today')}</GroupLabel>
      <TodayFast year={year} day={day} status={yearLog[String(day)]} onSet={(st) => setFast(year, day, st)} />
      <View>
        <SwitchRow
          icon="moon-waning-crescent"
          title={t('ramadan.taraweeh.title')}
          subtitle={t(isOddNight(night) ? 'ramadan.taraweeh.nightOdd' : 'ramadan.taraweeh.night', { n: night })}
          value={(taraweeh[String(year)] ?? []).includes(night)}
          onChange={() => toggleTaraweeh(year, night)}
          last
        />
      </View>

      <GroupLabel action={owed ? { label: t('ramadan.month.toMakeUp', { n: owed }), onPress: () => router.push('/ramadan/fasts') } : undefined}>
        {t('ramadan.group.month', { fasted, total })}
      </GroupLabel>
      <MonthGrid year={year} total={total} today={day} log={yearLog} />
      <ThemedText type="small" themeColor="textSecondary">
        {t('ramadan.month.hint')}
      </ThemedText>

      <GroupLabel>{t('ramadan.group.quran')}</GroupLabel>
      <View>
        <KhatmahRow cal={cal} day={day} />
        {juz ? <LinkRowAction icon="book-open-page-variant-outline" title={t('ramadan.juz.title', { juz: juz.juz })} subtitle={t('ramadan.juz.subtitle', { page: juz.page })} onPress={() => openPage(juz.page)} last /> : null}
      </View>

      <GroupLabel>{t('ramadan.group.tonight')}</GroupLabel>
      <View>
        {FEATURES.seerah && nightId && episode ? (
          <LinkRow icon="timeline-text-outline" title={episode.title} subtitle={t('ramadan.seerah.night', { n: night })} href={{ pathname: '/seerah/[id]', params: { id: nightId } }} last={night < 21} />
        ) : FEATURES.sunnah && night >= 30 ? (
          <LinkRow icon="timeline-text-outline" title={t('ramadan.seerah.sunnahTitle')} subtitle={t('ramadan.seerah.sunnahSubtitle')} href="/sunnah" last={night < 21} />
        ) : null}
        {night >= 21 ? (
          <LinkRow icon="star-four-points-outline" title={t('ramadan.lastTen.title')} subtitle={isOddNight(night) ? t('ramadan.lastTen.tonightOdd', { n: night }) : t('ramadan.lastTen.seek')} href="/ramadan/nights" last />
        ) : null}
      </View>

      {hadith ? (
        <>
          <GroupLabel>{t('ramadan.group.dayHadith', { day, title: hadith.title })}</GroupLabel>
          <HadithCard hadith={hadith.hadith} meaning={hadith.hadith.meaning} />
        </>
      ) : null}

      <Reminders />

      <GroupLabel>{t('ramadan.group.more')}</GroupLabel>
      <View>
        <LinkRow icon="table-clock" title={t('ramadan.link.timetable')} subtitle={t('ramadan.link.timetableMonth')} href="/ramadan/timetable" />
        <LinkRow icon="hands-pray" title={t('ramadan.link.guide')} subtitle={t('ramadan.link.guideSubtitle')} href="/ramadan/guide" />
        <LinkRow icon="gift-outline" title={t('ramadan.link.eid')} subtitle={t('ramadan.link.eidDuring')} href="/ramadan/eid" />
        <LinkRow icon="calendar-refresh" title={t('ramadan.link.fasts')} subtitle={owed ? t('ramadan.link.owed', { n: owed }) : t('ramadan.link.noneRecorded')} href="/ramadan/fasts" last />
      </View>

      <Panel style={styles.moonPanel}>
        <MoonAdjust />
      </Panel>
    </>
  );
}

/** A row that runs an action rather than opening a page. */
function LinkRowAction({ icon, title, subtitle, onPress, last }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; title: string; subtitle?: string; onPress: () => void; last?: boolean }) {
  const colors = useTheme();
  const { rtl } = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: 1, borderBottomColor: colors.divider }, pressed && { opacity: 0.6 }]}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
      <View style={styles.flex}>
        <ThemedText style={styles.rowTitle}>{title}</ThemedText>
        {subtitle ? (
          <ThemedText type="small" themeColor="textSecondary">
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} style={{ transform: [{ scaleX: rtl ? -1 : 1 }] }} />
    </Pressable>
  );
}

/**
 * The Ramadan khatmah: today's portion if a plan is running, or a plan that starts on the 1st
 * and finishes on the 29th (so the last night is free whether the month has 29 or 30 days).
 */
function KhatmahRow({ cal, day }: { cal: RamadanCalendar; day: number | null }) {
  const { t } = useT();
  const plan = khatmah.useValue();
  const first = cal.days[0];
  const start = () => {
    const begin = () => startKhatmah(29, first);
    if (plan)
      appAlert(t('ramadan.khatmah.confirmTitle'), t('ramadan.khatmah.confirmBody'), [
        { text: t('ramadan.cancel'), style: 'cancel' },
        { text: t('ramadan.khatmah.start'), onPress: begin },
      ]);
    else begin();
  };
  const isRamadanPlan = plan && first && plan.startedOn === `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-${String(first.getDate()).padStart(2, '0')}`;
  if (plan && isRamadanPlan && day) {
    const i = todayIndex(plan);
    const p = portion(plan, i);
    return (
      <LinkRowAction
        icon="book-check-outline"
        title={t('ramadan.khatmah.pages', { from: p.from, to: p.to })}
        subtitle={t('ramadan.khatmah.progress', { done: plan.done.length, days: plan.days })}
        onPress={() => router.push('/khatmah')}
      />
    );
  }
  return (
    <LinkRowAction
      icon="book-plus-outline"
      title={t('ramadan.khatmah.finishTitle')}
      subtitle={t('ramadan.khatmah.finishSubtitle')}
      onPress={start}
      last={!day}
    />
  );
}

/** Suhoor and Iftar reminders. */
function Reminders() {
  const { t } = useT();
  const r = reminderSettings.useValue();
  const minutes = [15, 30, 45, 60] as const;
  const set = (fn: (x: typeof r) => typeof r, needsPermission: boolean) => {
    if (needsPermission) enableWithPermission(() => reminderSettings.set(fn), true);
    else {
      reminderSettings.set(fn);
      rescheduleReminders();
    }
  };
  return (
    <>
      <GroupLabel>{t('ramadan.group.reminders')}</GroupLabel>
      <View>
        <SwitchRow
          icon="weather-night"
          title={t('ramadan.reminders.suhoor')}
          subtitle={r.suhoor.on ? t('ramadan.reminders.suhoorOn', { n: r.suhoor.minutes }) : t('ramadan.reminders.suhoorOff')}
          value={r.suhoor.on}
          onChange={(on) => set((x) => ({ ...x, suhoor: { ...x.suhoor, on } }), on)}
        />
        {r.suhoor.on ? (
          <View style={styles.minutes}>
            {minutes.map((m) => {
              const on = r.suhoor.minutes === m;
              return <MinuteChip key={m} label={t('ramadan.reminders.minutes', { n: m })} on={on} onPress={() => set((x) => ({ ...x, suhoor: { ...x.suhoor, minutes: m } }), false)} />;
            })}
          </View>
        ) : null}
        <SwitchRow
          icon="weather-sunset-down"
          title={t('ramadan.reminders.iftar')}
          subtitle={t('ramadan.reminders.iftarSubtitle')}
          value={r.iftar.on}
          onChange={(on) => set((x) => ({ ...x, iftar: { on } }), on)}
          last
        />
      </View>
    </>
  );
}

function MinuteChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={[styles.minute, { borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.accent : 'transparent' }]}>
      <ThemedText type="small" themeColor={on ? 'onAccent' : 'text'} style={styles.minuteLabel}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

// ---- Before Ramadan ---------------------------------------------------------------------------

function Before({ cal, daysUntil }: { cal: RamadanCalendar; daysUntil: number }) {
  const colors = useTheme();
  const { t, tag } = useT();
  const log = fastLog.useValue();
  const made = madeUp.useValue();
  const owed = owedFasts(log, made).reduce((n, y) => n + y.owed, 0);
  const first = cal.days[0];
  const eve = first ? new Date(first.getFullYear(), first.getMonth(), first.getDate() - 1) : null;

  return (
    <>
      <Panel style={styles.countdown}>
        <ThemedText type="small" themeColor="textSecondary">
          {cal.year ? t('ramadan.year', { year: cal.year }) : t('ramadan.yearPreview')}
        </ThemedText>
        <ThemedText style={styles.bigNumber}>{daysUntil}</ThemedText>
        <ThemedText themeColor="textSecondary">{t(daysUntil === 1 ? 'ramadan.before.toGo.one' : 'ramadan.before.toGo.other')}</ThemedText>
        {first ? (
          <View style={[styles.countdownFoot, { borderTopColor: colors.border }]}>
            <ThemedText type="small" themeColor="textSecondary" style={styles.centre}>
              {eve
                ? t('ramadan.before.firstFastEve', { date: dateLabel(first, tag), weekday: eve.toLocaleDateString(tag, { weekday: 'long' }) })
                : t('ramadan.before.firstFast', { date: dateLabel(first, tag) })}
            </ThemedText>
          </View>
        ) : null}
      </Panel>

      <GroupLabel>{t('ramadan.group.prepare')}</GroupLabel>
      <Panel style={styles.moonPanel}>
        <MoonAdjust />
      </Panel>
      <View>
        <KhatmahRow cal={cal} day={null} />
        <LinkRow icon="calendar-refresh" title={t('ramadan.link.fasts')} subtitle={owed ? t('ramadan.link.owedBefore', { n: owed }) : t('ramadan.link.makeUpBefore')} href="/ramadan/fasts" last />
      </View>

      <Reminders />

      <GroupLabel>{t('ramadan.group.more')}</GroupLabel>
      <View>
        <LinkRow icon="table-clock" title={t('ramadan.link.timetable')} subtitle={t('ramadan.link.timetableComing')} href="/ramadan/timetable" />
        <LinkRow icon="hands-pray" title={t('ramadan.link.guide')} subtitle={t('ramadan.link.guideSubtitle')} href="/ramadan/guide" />
        <LinkRow icon="gift-outline" title={t('ramadan.link.eid')} subtitle={t('ramadan.link.eidBefore')} href="/ramadan/eid" last />
      </View>
    </>
  );
}

// ---- Eid and Shawwal --------------------------------------------------------------------------

function After({ cal, eid }: { cal: RamadanCalendar; eid: boolean }) {
  const colors = useTheme();
  const { t } = useT();
  const log = fastLog.useValue();
  const made = madeUp.useValue();
  const shawwal = shawwalLog.useValue();
  const year = cal.year;
  const yearLog = log[String(year)] ?? {};
  const fasted = Object.values(yearLog).filter((x) => x === 'fasted').length;
  const owed = owedFasts(log, made).reduce((n, y) => n + y.owed, 0);
  const six = shawwal[String(year)] ?? [];
  const now = new Date();
  const doneToday = isShawwalToday(six, now);

  return (
    <>
      <Panel style={styles.countdown}>
        <MaterialCommunityIcons name="star-crescent" size={28} color={colors.text} />
        <ThemedText style={styles.eidTitle}>{eid ? t('ramadan.after.eid') : t('ramadan.after.title')}</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centre}>
          {fasted ? t(fasted === 1 ? 'ramadan.after.recorded.one' : 'ramadan.after.recorded.other', { n: fasted }) : t('ramadan.after.accept')}
        </ThemedText>
      </Panel>

      {!eid ? (
        <>
          <GroupLabel>{t('ramadan.group.shawwal', { n: six.length })}</GroupLabel>
          <View style={styles.sixRow}>
            {Array.from({ length: 6 }, (_, i) => (
              <View key={i} style={[styles.sixDot, { borderColor: i < six.length ? colors.accent : colors.border, backgroundColor: i < six.length ? colors.accent : 'transparent' }]} />
            ))}
          </View>
          <Pressable
            onPress={() => toggleShawwalToday(year, now)}
            accessibilityRole="button"
            accessibilityState={{ checked: doneToday }}
            style={({ pressed }) => [styles.mark, doneToday ? { backgroundColor: colors.accent } : { borderColor: colors.border, borderWidth: 1 }, pressed && { opacity: 0.7 }]}>
            <MaterialCommunityIcons name="check" size={18} color={doneToday ? colors.onAccent : colors.text} />
            <ThemedText type="small" style={[styles.minuteLabel, { color: doneToday ? colors.onAccent : colors.text }]}>
              {doneToday ? t('ramadan.after.fastedToday') : t('ramadan.after.fastingToday')}
            </ThemedText>
          </Pressable>
        </>
      ) : null}

      <GroupLabel>{t('ramadan.group.more')}</GroupLabel>
      <View>
        <LinkRow icon="gift-outline" title={t('ramadan.link.eid')} subtitle={t('ramadan.link.eidAfter')} href="/ramadan/eid" />
        <LinkRow icon="calendar-refresh" title={t('ramadan.link.fasts')} subtitle={owed ? t('ramadan.link.owed', { n: owed }) : t('ramadan.link.noneRecorded')} href="/ramadan/fasts" />
        <LinkRow icon="hands-pray" title={t('ramadan.link.guide')} href="/ramadan/guide" last />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: Spacing.four,
  },
  centre: {
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 60,
    paddingVertical: Spacing.two,
  },
  rowTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 500,
  },
  minuteLabel: {
    fontWeight: 500,
  },
  minutes: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingBottom: Spacing.three,
    paddingStart: 22 + Spacing.three,
  },
  minute: {
    borderWidth: 1,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.three,
    minHeight: 34,
    justifyContent: 'center',
  },
  moonPanel: {
    padding: Spacing.three,
  },
  countdown: {
    alignItems: 'center',
    gap: Spacing.one,
    paddingVertical: Spacing.four,
  },
  bigNumber: {
    fontFamily: Fonts.serif,
    fontSize: 96,
    lineHeight: 104,
    letterSpacing: -3,
    fontVariant: ['tabular-nums'],
  },
  countdownFoot: {
    alignSelf: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.three,
    paddingTop: Spacing.three,
  },
  eidTitle: {
    fontFamily: Fonts.serif,
    fontSize: 30,
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  sixRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  sixDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
  },
  mark: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one + 2,
    minHeight: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.full,
  },
});
