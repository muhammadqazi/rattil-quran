import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Panel, ToolScroll } from '@/components/tool-layout';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Key } from '@/i18n';
import { place } from '@/tools/location';
import { formatClock, methodName, prayerSettings, resolvedMethod } from '@/tools/prayer';
import {
  changeMadeUp,
  fastLog,
  IFTAR_SUNNAH,
  isOddNight,
  madeUp,
  NIGHT_DEEDS,
  nightLog,
  owedFasts,
  RAMADAN_DAYS,
  RAMADAN_VERSES,
  ramadanCalendar,
  ramadanDua,
  ramadanHadith,
  timetable,
  toggleNightDeed,
  tonight,
} from '@/tools/ramadan';
import { AskNote, DuaCard, GroupLabel, LinkRow } from '@/screens/ramadan/parts';
import { HadithCard, VerseBlock } from '@/screens/seerah/blocks';
import { seasonPreview } from '@/utils/season';

const shortDate = (d: Date, tag: string) => d.toLocaleDateString(tag, { weekday: 'short', day: 'numeric', month: 'short' });

// ---- Timetable --------------------------------------------------------------------------------

/** Every day of the month: when Suhoor ends (Fajr) and Iftar (Maghrib), where the reader is. */
export function TimetableScreen() {
  const colors = useTheme();
  const { t, tag, rtl } = useT();
  const now = useNow(60_000);
  const where = place.useValue();
  const settings = prayerSettings.useValue();
  const cal = ramadanCalendar(now, seasonPreview.useValue());
  const today = cal.stage.stage === 'during' ? cal.stage.day : null;
  const ramadan = cal.year ? t('ramadan.year', { year: cal.year }) : t('ramadan.yearPreview');
  // Times sit at the far edge of their column, whichever way the language reads.
  const colTime = [styles.colTime, rtl && styles.colTimeRtl];

  if (!where) {
    return (
      <ToolScroll title={t('ramadan.timetable.title')} subtitle={ramadan}>
        <LinkRow icon="map-marker-outline" title={t('ramadan.location.title')} subtitle={t('ramadan.location.subtitle')} href="/location" last />
      </ToolScroll>
    );
  }
  const rows = timetable(cal, where, settings);
  const method = methodName(resolvedMethod(settings, where));

  return (
    <ToolScroll title={t('ramadan.timetable.title')} subtitle={t('ramadan.withPlace', { ramadan, place: where.name })}>
      <View style={[styles.tableHead, { borderBottomColor: colors.border }]}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.colDay}>
          {t('ramadan.timetable.day')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          {t('ramadan.timetable.date')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={colTime}>
          {t('ramadan.timetable.suhoor')}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={colTime}>
          {t('ramadan.timetable.iftar')}
        </ThemedText>
      </View>
      <View>
        {rows.map((r) => {
          const on = r.day === today;
          return (
            <View
              key={r.day}
              accessible
              accessibilityLabel={t(on ? 'ramadan.timetable.rowToday' : 'ramadan.timetable.row', {
                day: r.day,
                date: shortDate(r.date, tag),
                suhoor: formatClock(r.suhoor),
                iftar: formatClock(r.iftar),
              })}
              style={[
                styles.tableRow,
                { borderBottomColor: colors.border },
                on && { backgroundColor: colors.surface, borderRadius: Radius.md, borderBottomColor: 'transparent' },
              ]}>
              <View style={styles.colDay}>
                <ThemedText style={[styles.dayNum, on && styles.strong]}>{r.day}</ThemedText>
                {isOddNight(r.day) ? <View style={[styles.oddDot, { backgroundColor: colors.text }]} /> : null}
              </View>
              <ThemedText type="small" themeColor={on ? 'text' : 'textSecondary'} style={styles.flex}>
                {shortDate(r.date, tag)}
              </ThemedText>
              <ThemedText style={[colTime, styles.time, on && styles.strong]}>{formatClock(r.suhoor)}</ThemedText>
              <ThemedText style={[colTime, styles.time, styles.strong]}>{formatClock(r.iftar)}</ThemedText>
            </View>
          );
        })}
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {t('ramadan.timetable.note', { method })}
      </ThemedText>
    </ToolScroll>
  );
}

// ---- The last ten nights ----------------------------------------------------------------------

/** The last ten nights: Laylat al-Qadr, its du'a, and what was done each night. */
export function NightsScreen() {
  const colors = useTheme();
  const { t, tag } = useT();
  const now = useNow(60_000);
  const cal = ramadanCalendar(now, seasonPreview.useValue());
  const log = nightLog.useValue();
  const yearLog = log[String(cal.year)] ?? {};
  const where = place.useValue();
  const settings = prayerSettings.useValue();
  const today = cal.stage.stage === 'during' ? tonight(cal.stage.day, cal.days.length, where, settings, now) : null;
  const qadr = ramadanDua('qadr');
  const seek = ramadanHadith('bukhari:2017');
  const effort = ramadanHadith('bukhari:2024');
  const itikaf = ramadanHadith('bukhari:2026');
  const nights = Array.from({ length: cal.days.length - 20 }, (_, i) => 21 + i);
  const [open, setOpen] = useState<number | null>(today && today >= 21 ? today : null);

  return (
    <ToolScroll title={t('ramadan.lastTen.title')} subtitle={t('ramadan.lastTen.seek')} contentStyle={styles.content}>
      <VerseBlock range={RAMADAN_VERSES.qadr} />

      <GroupLabel>{t('ramadan.nights.byNight')}</GroupLabel>
      <View>
        {nights.map((n, i) => {
          // The night comes before its day: night 21 is the evening before the 21st fast.
          const day = cal.days[n - 1];
          const evening = day ? new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1) : null;
          const done = yearLog[String(n)] ?? [];
          const expanded = open === n;
          const isTonight = today !== null && n === today;
          const odd = isOddNight(n);
          const a11yKey: Key = odd ? (isTonight ? 'ramadan.nights.a11yOddTonight' : 'ramadan.nights.a11yOdd') : isTonight ? 'ramadan.nights.a11yTonight' : 'ramadan.nights.a11y';
          const titleKey: Key = odd ? (isTonight ? 'ramadan.nights.oddNightTonight' : 'ramadan.nights.oddNight') : isTonight ? 'ramadan.nights.nightTonight' : 'ramadan.nights.night';
          return (
            <View key={n} style={[i < nights.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
              <Pressable
                onPress={() => setOpen(expanded ? null : n)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={t(a11yKey, { n, done: done.length, total: NIGHT_DEEDS.length })}
                style={({ pressed }) => [styles.nightRow, pressed && { opacity: 0.6 }]}>
                <View style={[styles.nightBadge, { borderColor: isTonight || odd ? colors.accent : colors.border, backgroundColor: isTonight ? colors.accent : 'transparent' }]}>
                  <ThemedText style={[styles.nightNum, { color: isTonight ? colors.onAccent : odd ? colors.text : colors.textSecondary }]}>{n}</ThemedText>
                </View>
                <View style={styles.flex}>
                  <ThemedText style={styles.nightTitle}>{t(titleKey, { n })}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {evening ? t('ramadan.nights.evening', { date: evening.toLocaleDateString(tag, { weekday: 'long', day: 'numeric', month: 'short' }) }) : ''}
                    {done.length ? ` · ${t('ramadan.nights.progress', { done: done.length, total: NIGHT_DEEDS.length })}` : ''}
                  </ThemedText>
                </View>
                <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
              </Pressable>
              {expanded ? (
                <View style={styles.deeds}>
                  {NIGHT_DEEDS.map((d) => {
                    const on = done.includes(d.key);
                    return (
                      <Pressable
                        key={d.key}
                        onPress={() => {
                          Haptics.selectionAsync();
                          toggleNightDeed(cal.year, n, d.key);
                        }}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                        style={({ pressed }) => [styles.deed, pressed && { opacity: 0.6 }]}>
                        <MaterialCommunityIcons name={on ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'} size={22} color={on ? colors.text : colors.textSecondary} />
                        <ThemedText>{d.label}</ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>

      {qadr ? (
        <>
          <GroupLabel>{t('ramadan.nights.dua')}</GroupLabel>
          <DuaCard dua={qadr} />
        </>
      ) : null}
      {seek ? <HadithCard hadith={seek.hadith} meaning={seek.hadith.meaning} /> : null}
      {effort ? <HadithCard hadith={effort.hadith} meaning={effort.hadith.meaning} /> : null}
      {itikaf ? (
        <>
          <GroupLabel>{t('ramadan.nights.itikaf')}</GroupLabel>
          <HadithCard hadith={itikaf.hadith} meaning={itikaf.hadith.meaning} />
          <AskNote>{t('ramadan.nights.itikafAsk')}</AskNote>
        </>
      ) : null}
    </ToolScroll>
  );
}

// ---- Du'as and the Sunnah of fasting -----------------------------------------------------------

/** Breaking the fast, the verses of fasting, and a hadith for each day of the month. */
export function GuideScreen() {
  const { t } = useT();
  const iftar = ramadanDua('iftar');
  return (
    <ToolScroll title={t('ramadan.guide.title')} subtitle={t('ramadan.guide.subtitle')} contentStyle={styles.content}>
      {iftar ? (
        <>
          <GroupLabel>{t('ramadan.guide.breaking')}</GroupLabel>
          <DuaCard dua={iftar} />
        </>
      ) : null}
      {IFTAR_SUNNAH && (__DEV__ || RAMADAN_DAYS.length) ? <HadithCard hadith={IFTAR_SUNNAH} meaning={IFTAR_SUNNAH.meaning} /> : null}

      <GroupLabel>{t('ramadan.guide.verses')}</GroupLabel>
      <VerseBlock range={RAMADAN_VERSES.fasting} />
      <VerseBlock range={RAMADAN_VERSES.near} />

      {RAMADAN_DAYS.length ? <GroupLabel>{t('ramadan.guide.eachDay')}</GroupLabel> : null}
      {RAMADAN_DAYS.map((d, i) => (
        <View key={i} style={styles.dayBlock}>
          <ThemedText type="small" themeColor="textSecondary">
            {t('ramadan.guide.day', { n: i + 1 })}
          </ThemedText>
          <ThemedText style={styles.dayTitle}>{d.title}</ThemedText>
          <HadithCard hadith={d.hadith} meaning={d.hadith.meaning} />
        </View>
      ))}

      <AskNote>{t('ramadan.guide.ask')}</AskNote>
    </ToolScroll>
  );
}

// ---- Zakat al-Fitr and Eid --------------------------------------------------------------------

/** Zakat al-Fitr for the household, and the Sunnah of the day of Eid. */
export function EidScreen() {
  const colors = useTheme();
  const { t } = useT();
  const [people, setPeople] = useState(1);
  const obligation = ramadanHadith('bukhari:1503');
  const purpose = ramadanHadith('abudawud:1609');
  const dates = ramadanHadith('bukhari:953');
  const shawwal = ramadanHadith('muslim:1164');

  return (
    <ToolScroll title={t('ramadan.link.eid')} subtitle={t('ramadan.eid.subtitle')} contentStyle={styles.content}>
      <Panel style={styles.zakat}>
        <ThemedText type="small" themeColor="textSecondary">
          {t('ramadan.eid.household')}
        </ThemedText>
        <View style={styles.stepper}>
          <StepButton icon="minus" label={t('ramadan.eid.fewer')} disabled={people <= 1} onPress={() => setPeople((n) => Math.max(1, n - 1))} />
          <View style={styles.stepValue}>
            <ThemedText style={styles.bigValue}>{people}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {t(people === 1 ? 'ramadan.eid.people.one' : 'ramadan.eid.people.other')}
            </ThemedText>
          </View>
          <StepButton icon="plus" label={t('ramadan.eid.more')} onPress={() => setPeople((n) => n + 1)} />
        </View>
        <View style={[styles.zakatResult, { borderTopColor: colors.border }]}>
          <ThemedText style={styles.zakatLine}>
            {t('ramadan.eid.amount', { n: people })}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('ramadan.eid.measure')}
          </ThemedText>
        </View>
      </Panel>
      <AskNote>{t('ramadan.eid.ask')}</AskNote>

      {obligation ? <HadithCard hadith={obligation.hadith} meaning={obligation.hadith.meaning} /> : null}
      {purpose ? <HadithCard hadith={purpose.hadith} meaning={purpose.hadith.meaning} /> : null}

      <GroupLabel>{t('ramadan.eid.day')}</GroupLabel>
      <View style={styles.eidList}>
        <EidPoint icon="food-apple-outline" text={t('ramadan.eid.dates')} />
        <EidPoint icon="hands-pray" text={t('ramadan.eid.prayer')} />
        <EidPoint icon="account-group-outline" text={t('ramadan.eid.greet')} />
      </View>
      {dates ? <HadithCard hadith={dates.hadith} meaning={dates.hadith.meaning} /> : null}
      {shawwal ? (
        <>
          <GroupLabel>{t('ramadan.eid.after')}</GroupLabel>
          <HadithCard hadith={shawwal.hadith} meaning={shawwal.hadith.meaning} />
        </>
      ) : null}
    </ToolScroll>
  );
}

function EidPoint({ icon, text }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; text: string }) {
  const colors = useTheme();
  return (
    <View style={styles.eidPoint}>
      <MaterialCommunityIcons name={icon} size={20} color={colors.text} />
      <ThemedText style={[styles.flex, styles.eidText]}>{text}</ThemedText>
    </View>
  );
}

function StepButton({ icon, label, onPress, disabled }: { icon: 'minus' | 'plus'; label: string; onPress: () => void; disabled?: boolean }) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.step, { borderColor: colors.border, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }]}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

// ---- Fasts to make up -------------------------------------------------------------------------

/** Fasts owed from each Ramadan, and a way to count them off as they're made up. */
export function FastsScreen() {
  const colors = useTheme();
  const { t } = useT();
  const log = fastLog.useValue();
  const made = madeUp.useValue();
  const years = owedFasts(log, made);
  const owed = years.reduce((n, y) => n + y.owed, 0);
  const aishah = ramadanHadith('bukhari:1950');

  return (
    <ToolScroll title={t('ramadan.link.fasts')} subtitle={owed ? t('ramadan.fasts.stillOwed', { n: owed }) : t('ramadan.fasts.nothingOwed')} contentStyle={styles.content}>
      {years.length ? (
        <View>
          {years.map((y, i) => (
            <View key={y.year} style={[styles.owedRow, i < years.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
              <View style={styles.flex}>
                <ThemedText style={styles.nightTitle}>{t('ramadan.year', { year: y.year })}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('ramadan.fasts.counts', { missed: y.missed, madeUp: y.madeUp })}
                </ThemedText>
              </View>
              <StepButton icon="minus" label={t('ramadan.fasts.fewer', { year: y.year })} disabled={y.madeUp === 0} onPress={() => changeMadeUp(y.year, -1)} />
              <View style={styles.owedValue}>
                <ThemedText style={[styles.bigSmall, { color: y.owed ? colors.text : colors.textTertiary }]}>{y.owed}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('ramadan.fasts.owed')}
                </ThemedText>
              </View>
              <StepButton icon="plus" label={t('ramadan.fasts.madeOne', { year: y.year })} disabled={y.owed === 0} onPress={() => changeMadeUp(y.year, 1)} />
            </View>
          ))}
        </View>
      ) : (
        <ThemedText themeColor="textSecondary">{t('ramadan.fasts.empty')}</ThemedText>
      )}
      {aishah ? <HadithCard hadith={aishah.hadith} meaning={aishah.hadith.meaning} /> : null}
      <AskNote>{t('ramadan.fasts.ask')}</AskNote>
    </ToolScroll>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    gap: Spacing.four,
  },
  tableHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: -Spacing.three,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 46,
    paddingHorizontal: Spacing.one,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  colDay: {
    width: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  colTime: {
    width: 86,
    textAlign: 'right',
  },
  colTimeRtl: {
    textAlign: 'left',
  },
  strong: {
    fontWeight: 600,
  },
  dayNum: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 400,
    fontVariant: ['tabular-nums'],
  },
  oddDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  time: {
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  nightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 62,
    paddingVertical: Spacing.two,
  },
  nightBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nightNum: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: 500,
    fontVariant: ['tabular-nums'],
  },
  nightTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 500,
  },
  deeds: {
    paddingStart: 38 + Spacing.three,
    paddingBottom: Spacing.three,
    gap: Spacing.one,
  },
  deed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 40,
  },
  dayBlock: {
    gap: Spacing.two,
  },
  dayTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 500,
  },
  zakat: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.five,
  },
  step: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    alignItems: 'center',
    minWidth: 64,
  },
  bigValue: {
    fontFamily: Fonts.serif,
    fontSize: 44,
    lineHeight: 52,
    fontVariant: ['tabular-nums'],
  },
  zakatResult: {
    alignSelf: 'stretch',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.three,
    gap: Spacing.one,
    alignItems: 'center',
  },
  zakatLine: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 500,
    textAlign: 'center',
  },
  eidList: {
    gap: Spacing.three,
  },
  eidPoint: {
    flexDirection: 'row',
    gap: Spacing.three,
    alignItems: 'flex-start',
  },
  eidText: {
    fontSize: 16,
    lineHeight: 24,
  },
  owedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 72,
    paddingVertical: Spacing.two,
  },
  owedValue: {
    alignItems: 'center',
    minWidth: 44,
  },
  bigSmall: {
    fontFamily: Fonts.serif,
    fontSize: 26,
    lineHeight: 32,
    fontVariant: ['tabular-nums'],
  },
});
