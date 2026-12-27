import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { Toggle } from '@/components/ui';
import { Panel } from '@/components/tool-layout';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Key } from '@/i18n';
import { hijriAdjust } from '@/tools/hijri';
import type { Place } from '@/tools/location';
import { formatClock, formatCountdown, type PrayerSettings } from '@/tools/prayer';
import { cycleFast, isOddNight, nextFastMoment, type FastStatus, type RamadanDua } from '@/tools/ramadan';
import { rescheduleReminders } from '@/tools/reminders';

/**
 * The fast as it runs: a ring that fills from dawn to sunset (or, at night, from Iftar to the
 * end of Suhoor), the countdown to the next of the two, and today's times beneath.
 */
export function FastHero({ where, settings, day, total }: { where: Place; settings: PrayerSettings; day: number; total: number }) {
  const colors = useTheme();
  const { t } = useT();
  const now = useNow(1000);
  const next = nextFastMoment(where, settings, now);
  const span = next.at.getTime() - next.from.getTime();
  const progress = span > 0 ? Math.min(1, Math.max(0, (now.getTime() - next.from.getTime()) / span)) : 0;
  const size = 196;
  const stroke = 2;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const label = next.kind === 'iftar' ? t('ramadan.hero.iftarIn') : t('ramadan.hero.suhoorIn');
  const countdown = formatCountdown(next.at.getTime() - now.getTime());
  const a11y = t(next.kind === 'iftar' ? 'ramadan.hero.iftarA11y' : 'ramadan.hero.suhoorA11y', { countdown, time: formatClock(next.at) });

  return (
    <Panel style={styles.hero}>
      <ThemedText type="small" themeColor="textSecondary">
        {t('ramadan.hero.day', { day, total })}
      </ThemedText>
      <View style={{ width: size, height: size }} accessible accessibilityLabel={a11y}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.accent}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${c * progress} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.heroCentre]}>
          <MaterialCommunityIcons name={next.kind === 'iftar' ? 'weather-sunset-down' : 'weather-night'} size={22} color={colors.text} />
          <ThemedText type="small" themeColor="textSecondary">
            {label}
          </ThemedText>
          <ThemedText style={styles.heroCount}>{countdown}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t('ramadan.hero.at', { time: formatClock(next.at) })}
          </ThemedText>
        </View>
      </View>
      <ThemedText type="small" themeColor="textSecondary">
        {where.name}
      </ThemedText>
    </Panel>
  );
}

/** A label above a group on the Ramadan pages. */
export function GroupLabel({ children, action }: { children: string; action?: { label: string; onPress: () => void } }) {
  return (
    <View style={styles.groupLabel}>
      <ThemedText type="small" themeColor="textSecondary" style={styles.groupText}>
        {children}
      </ThemedText>
      {action ? (
        <Pressable onPress={action.onPress} hitSlop={10} accessibilityRole="button">
          <ThemedText type="small" style={styles.strong}>
            {action.label}
          </ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const STATUS_LOOK: Record<FastStatus, { icon: 'check' | 'close' | 'minus'; labelKey: Key }> = {
  fasted: { icon: 'check', labelKey: 'ramadan.status.fasted' },
  missed: { icon: 'close', labelKey: 'ramadan.status.missed' },
  excused: { icon: 'minus', labelKey: 'ramadan.status.excused' },
};

/**
 * The month at a glance: one cell per day, marked as the reader records each fast (tap to
 * cycle fasted → missed → excused → unmarked). The odd nights of the last ten are starred.
 */
export function MonthGrid({ year, total, today, log }: { year: number; total: number; today: number | null; log: Record<string, FastStatus> }) {
  const colors = useTheme();
  const { t } = useT();
  const [width, setWidth] = useState(0);
  // Square cells, six to a row; on a wide screen (iPad) ten, a row for each ten days of the month.
  const perRow = width > 600 ? 10 : 6;
  const size = width ? Math.floor((width - (perRow - 1) * Spacing.two) / perRow) : 0;
  return (
    <View style={styles.grid} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {Array.from({ length: total }, (_, i) => {
        const day = i + 1;
        const status = log[String(day)];
        const future = today !== null ? day > today : false;
        const isToday = day === today;
        const look = status ? STATUS_LOOK[status] : null;
        const odd = isOddNight(day);
        const a11y = look
          ? t(odd ? 'ramadan.grid.dayStatusOdd' : 'ramadan.grid.dayStatus', { day, status: t(look.labelKey) })
          : t(odd ? 'ramadan.grid.dayOdd' : 'ramadan.grid.day', { day });
        return (
          <Pressable
            key={day}
            disabled={future}
            onPress={() => {
              Haptics.selectionAsync();
              cycleFast(year, day);
            }}
            accessibilityRole="button"
            accessibilityLabel={a11y}
            accessibilityHint={future ? undefined : t('ramadan.grid.hint')}
            style={({ pressed }) => [
              styles.cell,
              {
                width: size,
                height: size,
                borderColor: isToday ? colors.accent : colors.border,
                backgroundColor: status === 'fasted' ? colors.accent : colors.surface,
                opacity: future ? 0.4 : 1,
              },
              isToday && styles.cellToday,
              pressed && { transform: [{ scale: 0.94 }] },
            ]}>
            {look ? (
              <MaterialCommunityIcons name={look.icon} size={16} color={status === 'fasted' ? colors.onAccent : colors.textSecondary} />
            ) : (
              <ThemedText type="small" style={[styles.cellText, isToday && styles.strong]}>
                {day}
              </ThemedText>
            )}
            {odd ? <View style={[styles.star, { backgroundColor: status === 'fasted' ? colors.onAccent : colors.text }]} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Today's fast, marked in one tap. */
export function TodayFast({ year, day, status, onSet }: { year: number; day: number; status?: FastStatus; onSet: (s: FastStatus | null) => void }) {
  const colors = useTheme();
  const { t } = useT();
  const options: FastStatus[] = ['fasted', 'missed', 'excused'];
  return (
    <View style={styles.todayRow} accessibilityLabel={t('ramadan.today.a11y', { year, day })}>
      {options.map((o) => {
        const on = status === o;
        return (
          <Pressable
            key={o}
            onPress={() => {
              Haptics.selectionAsync();
              onSet(on ? null : o);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={({ pressed }) => [
              styles.todayOption,
              { borderColor: on ? colors.accent : colors.border, backgroundColor: on ? colors.accent : 'transparent' },
              pressed && { opacity: 0.7 },
            ]}>
            <MaterialCommunityIcons name={STATUS_LOOK[o].icon} size={16} color={on ? colors.onAccent : colors.textSecondary} />
            <ThemedText type="small" themeColor={on ? 'onAccent' : 'text'} style={styles.medium}>
              {t(STATUS_LOOK[o].labelKey)}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A row with a switch, for reminders and the night's Taraweeh. */
export function SwitchRow({
  icon,
  title,
  subtitle,
  value,
  onChange,
  last,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={title}
      style={[styles.row, !last && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
      <View style={styles.flex}>
        <ThemedText>{title}</ThemedText>
        {subtitle ? (
          <ThemedText type="small" themeColor="textSecondary">
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      {/* The row is the switch (for taps and screen readers); the toggle only shows its state. */}
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Toggle value={value} onChange={onChange} label={title} />
      </View>
    </Pressable>
  );
}

/** A row that opens another Ramadan page. */
export function LinkRow({ icon, title, subtitle, href, trailing, last }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; title: string; subtitle?: string; href: Parameters<typeof router.push>[0]; trailing?: ReactNode; last?: boolean }) {
  const colors = useTheme();
  const { rtl } = useT();
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: 1, borderBottomColor: colors.divider }, pressed && { opacity: 0.6 }]}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
      <View style={styles.flex}>
        <ThemedText style={styles.linkTitle}>{title}</ThemedText>
        {subtitle ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      {trailing ?? <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} style={{ transform: [{ scaleX: rtl ? -1 : 1 }] }} />}
    </Pressable>
  );
}

/** A du'a: its Arabic as narrated, how to say it, what it means, and where it's from. */
export function DuaCard({ dua }: { dua: RamadanDua }) {
  const colors = useTheme();
  const { t } = useT();
  const reference = `${dua.hadith.name} ${dua.hadith.cite}`;
  return (
    <Panel style={styles.dua}>
      <View style={styles.duaHead}>
        <ThemedText type="small" style={styles.strong}>
          {dua.title}
        </ThemedText>
        {dua.when ? (
          <ThemedText type="small" themeColor="textSecondary">
            {dua.when}
          </ThemedText>
        ) : null}
      </View>
      <ThemedText style={[styles.arabic, { color: colors.pageText }]}>{dua.hadith.arabic}</ThemedText>
      <ThemedText style={[styles.translit, { color: colors.text }]}>{dua.translit}</ThemedText>
      <ThemedText style={[styles.meaning, { color: colors.translationText }]}>{dua.meaning}</ThemedText>
      <View style={[styles.duaFooter, { borderTopColor: colors.border }]}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.flex}>
          {reference} · {dua.hadith.grade}
        </ThemedText>
        {dua.hadith.book ? (
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/hadith/[key]/[book]',
                params: { key: dua.hadith.collection, book: String(dua.hadith.book), hadith: String(dua.hadith.index) },
              })
            }
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t('ramadan.dua.readFullA11y', { reference })}>
            <ThemedText type="small" themeColor="textSecondary">
              {t('ramadan.dua.readFull')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </Panel>
  );
}

/**
 * Moon sighting: the app's calendar follows Umm al-Qura, and many countries begin the month a
 * day later or earlier. One setting moves every Hijri date in the app.
 */
export function MoonAdjust() {
  const colors = useTheme();
  const { t } = useT();
  const shift = hijriAdjust.useValue();
  const options = [-1, 0, 1];
  const label = (n: number) => (n === 0 ? t('ramadan.moon.ummAlQura') : n < 0 ? t('ramadan.moon.later') : t('ramadan.moon.earlier'));
  return (
    <View style={styles.moon}>
      <View style={styles.moonText}>
        <ThemedText>{t('ramadan.moon.title')}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t('ramadan.moon.body')}
        </ThemedText>
      </View>
      <View style={[styles.segment, { borderColor: colors.border }]}>
        {options.map((n) => {
          const on = shift === n;
          return (
            <Pressable
              key={n}
              onPress={() => {
                Haptics.selectionAsync();
                hijriAdjust.set(n);
                rescheduleReminders();
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[styles.segmentItem, on && { backgroundColor: colors.accent }]}>
              <ThemedText type="small" style={[styles.medium, { color: on ? colors.onAccent : colors.text }]} numberOfLines={1}>
                {label(n)}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A note set apart from the hadith: a pointer to ask a scholar, never a ruling. */
export function AskNote({ children }: { children: string }) {
  const colors = useTheme();
  const { t } = useT();
  return (
    <View style={[styles.ask, { borderColor: colors.border }]}>
      <View style={styles.askLabel}>
        <MaterialCommunityIcons name="account-question-outline" size={15} color={colors.textSecondary} />
        <ThemedText type="small" themeColor="textSecondary">
          {t('ramadan.ask.label')}
        </ThemedText>
      </View>
      <ThemedText style={styles.askText}>{children}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  hero: {
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  heroCentre: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  strong: {
    fontWeight: 600,
  },
  medium: {
    fontWeight: 500,
  },
  heroCount: {
    fontFamily: Fonts.serif,
    fontSize: 40,
    lineHeight: 48,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  groupLabel: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: -Spacing.two,
  },
  groupText: {
    fontSize: 13,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  cell: {
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellToday: {
    borderWidth: 1.5,
  },
  cellText: {
    fontVariant: ['tabular-nums'],
  },
  star: {
    position: 'absolute',
    top: 5,
    end: 5,
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  todayRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  todayOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one + 2,
    minHeight: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 60,
    paddingVertical: Spacing.two,
  },
  linkTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: 500,
  },
  dua: {
    padding: Spacing.three,
    gap: Spacing.three,
  },
  duaHead: {
    gap: 2,
  },
  arabic: {
    fontSize: 22,
    lineHeight: 42,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  translit: {
    fontSize: 15,
    lineHeight: 23,
  },
  meaning: {
    fontSize: 15,
    lineHeight: 24,
    fontWeight: 400,
  },
  duaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
  moon: {
    gap: Spacing.three,
  },
  moonText: {
    gap: 2,
  },
  segment: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: Radius.full,
    padding: 3,
  },
  segmentItem: {
    flex: 1,
    minHeight: 38,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.one,
  },
  ask: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: Radius.card,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  askLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
  },
  askText: {
    fontSize: 15,
    lineHeight: 22,
  },
});
