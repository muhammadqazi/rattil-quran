import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { appAlert } from '@/components/app-dialog';
import { Icon } from '@/components/icon';
import { ListRow, SectionLabel } from '@/components/list-row';
import { useDrawer } from '@/components/side-drawer';
import { ThemedText } from '@/components/themed-text';
import { ProgressRing, ToolList, ToolScroll } from '@/components/tool-layout';
import { Chip, Header, IconButton, PillButton, Segmented, Toggle, Txt, Type } from '@/components/ui';
import { Manrope } from '@/constants/theme';
import { getPageSummary } from '@/data/quran-db';
import { useTheme } from '@/hooks/use-theme';
import { useT, type Key } from '@/i18n';
import { NAMES } from '@/tools/asma';
import { formatHijri, HIJRI_MONTHS, hijriMonthDays, ISLAMIC_EVENTS, toHijri } from '@/tools/hijri';
import { khatmah, PLAN_LENGTHS, portion, startKhatmah, todayIndex, toggleDay } from '@/tools/khatmah';
import { enableWithPermission } from '@/screens/tools/prayer';
import { reminderSettings, rescheduleReminders } from '@/tools/reminders';
import { countTasbih, PHRASES, TARGETS, tasbih } from '@/tools/tasbih';
import { readyPage } from '@/utils/page-fonts';

// ---- Tasbih ------------------------------------------------------------------------------------

export function TasbihScreen() {
  const colors = useTheme();
  const { t, tag } = useT();
  const insets = useSafeAreaInsets();
  const drawer = useDrawer();
  const s = tasbih.useValue();
  const phrase = PHRASES[s.phrase];
  const inRound = s.count % s.target;
  const rounds = Math.floor(s.count / s.target);
  const todayCount = s.day === new Date().toDateString() ? s.today : 0;

  const tap = () => {
    const completed = countTasbih();
    if (s.haptics) {
      Haptics.impactAsync(completed ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <Header
        style={styles.header}
        left={
          router.canGoBack() ? (
            <IconButton icon="back" label={t('common.back')} onPress={() => router.back()} />
          ) : (
            <IconButton icon="menu" label={t('common.menu')} onPress={() => drawer?.open()} />
          )
        }
        title={t('prayer.tasbih.title')}
        right={<IconButton icon="reset" label={t('prayer.tasbih.reset')} onPress={() => tasbih.set((x) => ({ ...x, count: 0 }))} />}
      />
      <ScrollView contentContainerStyle={[styles.tasbihBody, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <ThemedText style={[styles.phraseAr, { color: colors.pageText }]}>{phrase.ar}</ThemedText>
        <ThemedText style={styles.phraseEn}>{phrase.en}</ThemedText>
        <Txt kind="small" muted style={styles.centerText}>
          {phrase.meaning}
        </Txt>

        <Pressable
          onPress={tap}
          accessibilityRole="button"
          accessibilityLabel={t('prayer.tasbih.count', { n: inRound, target: s.target })}
          style={({ pressed }) => [styles.tapArea, pressed && { transform: [{ scale: 0.98 }] }]}>
          <View style={styles.tapCircle}>
            <View style={StyleSheet.absoluteFill}>
              <ProgressRing progress={inRound / s.target} size={264} stroke={1} />
            </View>
            <ThemedText style={styles.bigCount}>{inRound}</ThemedText>
            <Txt kind="small" muted>
              {rounds
                ? t(rounds === 1 ? 'prayer.tasbih.ofRounds.one' : 'prayer.tasbih.ofRounds.other', { target: s.target, n: rounds })
                : t('prayer.tasbih.of', { target: s.target })}
            </Txt>
          </View>
        </Pressable>
        <Txt kind="caption" muted>
          {t('prayer.tasbih.hint')}
        </Txt>

        <View style={styles.flexGrow} />

        <View style={styles.stretch}>
          <Segmented
            height={38}
            options={TARGETS.map((n) => ({ value: n, label: n.toLocaleString(tag) }))}
            value={s.target}
            onChange={(n) => tasbih.set((x) => ({ ...x, target: n, count: 0 }))}
          />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.phraseRow} style={styles.phraseScroll}>
          {PHRASES.map((p, i) => (
            <Chip key={p.en} label={p.en} outlineSelected selected={i === s.phrase} onPress={() => tasbih.set((x) => ({ ...x, phrase: i, count: 0 }))} />
          ))}
        </ScrollView>

        <View style={[styles.stretch, styles.tasbihFoot, { borderTopColor: colors.divider }]}>
          <Txt kind="caption" muted style={styles.flex}>
            {`${t('prayer.tasbih.today')} ${todayCount.toLocaleString(tag)} · ${t('prayer.tasbih.allTime')} ${s.total.toLocaleString(tag)}`}
          </Txt>
          <Txt kind="caption">{t('prayer.tasbih.vibration')}</Txt>
          <Toggle value={s.haptics} label={t('prayer.tasbih.vibration')} onChange={(v) => tasbih.set((x) => ({ ...x, haptics: v }))} />
        </View>
      </ScrollView>
    </View>
  );
}

// ---- Khatmah -----------------------------------------------------------------------------------

export function KhatmahScreen() {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t, rtl, tag } = useT();
  const plan = khatmah.useValue();
  const reminders = reminderSettings.useValue();

  if (!plan) {
    return (
      <ToolScroll title={t('prayer.khatmah.title')} subtitle={t('prayer.khatmah.subtitle')} leading="menu">
        <Txt kind="label" style={styles.heading}>
          {t('prayer.khatmah.heading')}
        </Txt>
        <Txt kind="body" muted>
          {t('prayer.khatmah.intro')}
        </Txt>
        <View>
          {PLAN_LENGTHS.map((l, i) => (
            <ListRow
              key={l.days}
              title={l.label}
              subtitle={t('prayer.khatmah.aboutPages', { n: Math.ceil(604 / l.days) })}
              trailing={<Icon name={rtl ? 'back' : 'forward'} size={18} color={colors.textSecondary} />}
              onPress={() => startKhatmah(l.days)}
              last={i === PLAN_LENGTHS.length - 1}
            />
          ))}
        </View>
      </ToolScroll>
    );
  }

  const day = todayIndex(plan);
  const today = portion(plan, day);
  const fromSurah = getPageSummary(db, today.from).surah;
  const toSurah = getPageSummary(db, today.to).surah;
  const doneToday = plan.done.includes(day);
  const progress = plan.done.length / plan.days;
  const finished = plan.done.length === plan.days;

  const length = PLAN_LENGTHS.find((l) => l.days === plan.days);

  return (
    <ToolScroll
      title={t('prayer.khatmah.title')}
      subtitle={length ? length.label : t('prayer.khatmah.dayOf', { day: day + 1, total: plan.days })}
      leading="menu">
      <View style={styles.khatmahTop}>
        <Txt kind="caption" muted>
          {t('prayer.khatmah.dayOf', { day: Math.min(day, plan.days - 1) + 1, total: plan.days })}
        </Txt>
        <ThemedText style={styles.percent}>{`${Math.round(progress * 100).toLocaleString(tag)}%`}</ThemedText>
        <Txt kind="body" muted>
          {t('tools.khatmah.ofQuran')}
        </Txt>
        <View style={[styles.track, { backgroundColor: colors.border }]}>
          <View style={[styles.trackFill, { width: `${progress * 100}%`, backgroundColor: colors.text }]} />
        </View>
      </View>

      {finished ? (
        <Txt kind="label" style={styles.heading}>
          {t('prayer.khatmah.complete')}
        </Txt>
      ) : (
        <View>
          <Txt kind="caption" muted>
            {t('tools.khatmah.today')}
          </Txt>
          <ThemedText style={styles.todayPages}>{t('prayer.khatmah.pages', { from: today.from, to: today.to })}</ThemedText>
          <Txt kind="body" muted>
            {toSurah.number !== fromSurah.number ? t('prayer.khatmah.surahRange', { from: fromSurah.name, to: toSurah.name }) : fromSurah.name}
          </Txt>
          <View style={styles.khatmahActions}>
            <PillButton
              height={48}
              label={t('prayer.khatmah.read')}
              onPress={() => readyPage(today.from).then(() => router.push({ pathname: '/reader', params: { page: String(today.from) } }))}
              style={styles.readButton}
            />
            <Pressable
              onPress={() => toggleDay(day)}
              accessibilityRole="button"
              accessibilityState={{ checked: doneToday }}
              hitSlop={10}
              style={styles.markDone}>
              {doneToday ? <Icon name="check" size={16} color={colors.text} /> : null}
              <Txt kind="label">{doneToday ? t('prayer.khatmah.doneToday') : t('prayer.khatmah.markDone')}</Txt>
            </Pressable>
          </View>
        </View>
      )}

      <ListRow
        title={t('prayer.khatmah.reminder')}
        subtitle={
          reminders.khatmah.on
            ? t('prayer.khatmah.everyDay', {
                time: `${String(reminders.khatmah.hour).padStart(2, '0')}:${String(reminders.khatmah.minute).padStart(2, '0')}`,
              })
            : t('prayer.khatmah.off')
        }
        trailing={<Icon name={reminders.khatmah.on ? 'bell' : 'belloff'} size={20} color={reminders.khatmah.on ? colors.text : colors.textSecondary} />}
        onPress={() => {
          const on = !reminders.khatmah.on;
          const apply = () => reminderSettings.set((r) => ({ ...r, khatmah: { ...r.khatmah, on } }));
          if (on) enableWithPermission(apply);
          else {
            apply();
            rescheduleReminders();
          }
        }}
        last
      />

      <View>
        <SectionLabel>{t('prayer.khatmah.plan')}</SectionLabel>
        <View style={styles.daysGrid}>
          {Array.from({ length: plan.days }, (_, i) => {
            const done = plan.done.includes(i);
            const p = portion(plan, i);
            return (
              <Pressable
                key={i}
                onPress={() => toggleDay(i)}
                accessibilityRole="button"
                accessibilityLabel={t(done ? 'prayer.khatmah.dayA11yDone' : 'prayer.khatmah.dayA11y', { day: i + 1, from: p.from, to: p.to })}
                style={[
                  styles.dayCell,
                  { borderColor: i === day ? colors.text : colors.border },
                  done && { backgroundColor: colors.accent, borderColor: colors.accent },
                ]}>
                <ThemedText style={[Type.caption, { color: done ? colors.onAccent : colors.text }]}>
                  {i + 1}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        onPress={() =>
          appAlert(t('prayer.khatmah.end.title'), t('prayer.khatmah.end.body'), [
            { text: t('prayer.khatmah.end.cancel'), style: 'cancel' },
            { text: t('prayer.khatmah.end.confirm'), style: 'destructive', onPress: () => khatmah.set(null) },
          ])
        }
        accessibilityRole="button"
        style={styles.endPlan}>
        <Txt kind="caption" muted>
          {t('prayer.khatmah.end.confirm')}
        </Txt>
      </Pressable>
    </ToolScroll>
  );
}

// ---- Hijri calendar ----------------------------------------------------------------------------

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6].map((d) => `prayer.calendar.weekday.${d}` as Key);

export function CalendarScreen() {
  const colors = useTheme();
  const { t, tag, rtl } = useT();
  const todayH = useMemo(() => toHijri(new Date()), []);
  const [view, setView] = useState({ year: todayH.year, month: todayH.month });
  const days = useMemo(() => hijriMonthDays(view.year, view.month), [view]);
  const lead = days[0]?.getDay() ?? 0;
  const todayStr = new Date().toDateString();
  const events = ISLAMIC_EVENTS.filter((e) => e.month === view.month);

  const shift = (delta: number) =>
    setView((v) => {
      const m = v.month + delta;
      return m < 1 ? { year: v.year - 1, month: 12 } : m > 12 ? { year: v.year + 1, month: 1 } : { year: v.year, month: m };
    });

  const gregRange = days.length
    ? `${days[0].toLocaleDateString(tag, { month: 'short', day: 'numeric' })} – ${days[days.length - 1].toLocaleDateString(tag, { month: 'short', day: 'numeric', year: 'numeric' })}`
    : '';
  const longDate = (d: Date) => d.toLocaleDateString(tag, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const monthName = HIJRI_MONTHS[view.month - 1].en;

  return (
    <ToolScroll title={t('prayer.calendar.title')} subtitle={t('prayer.calendar.todayIs', { date: formatHijri(todayH) })} leading="menu">
      <View style={styles.monthHeader}>
        <IconButton icon={rtl ? 'forward' : 'back'} label={t('prayer.calendar.prev')} onPress={() => shift(-1)} />
        <View style={styles.monthTitle}>
          <ThemedText style={styles.monthName}>{t('prayer.calendar.monthYear', { month: monthName, year: view.year })}</ThemedText>
          <Txt kind="caption" muted>
            {`\u2067${HIJRI_MONTHS[view.month - 1].ar}\u2069 · ${gregRange}`}
          </Txt>
        </View>
        <IconButton icon={rtl ? 'back' : 'forward'} label={t('prayer.calendar.next')} onPress={() => shift(1)} />
      </View>

      <View>
        <View style={styles.weekRow}>
          {WEEKDAYS.map((w) => (
            <ThemedText key={w} themeColor="textSecondary" style={[Type.caption, styles.weekday]}>
              {t(w)}
            </ThemedText>
          ))}
        </View>
        <View style={styles.monthGrid}>
          {Array.from({ length: lead }, (_, i) => (
            <View key={`b${i}`} style={styles.dayBox} />
          ))}
          {days.map((d, i) => {
            const isToday = d.toDateString() === todayStr;
            const hasEvent = events.some((e) => e.day === i + 1);
            const white = i + 1 >= 13 && i + 1 <= 15;
            return (
              <View
                key={i}
                style={styles.dayBox}
                accessible
                accessibilityLabel={t('prayer.calendar.dayA11y', { day: i + 1, month: monthName, date: longDate(d) })}>
                {/* Today is the filled circle; the white days (13th–15th) are outlined. */}
                <View
                  style={[
                    styles.dayCircle,
                    white && { borderColor: colors.border },
                    isToday && { backgroundColor: colors.accent, borderColor: colors.accent },
                  ]}>
                  <ThemedText style={[styles.dayNumber, { color: isToday ? colors.onAccent : colors.text }, isToday && styles.strong]}>
                    {i + 1}
                  </ThemedText>
                  <ThemedText style={[styles.gregDay, { color: isToday ? colors.onAccent : colors.textSecondary }]}>
                    {d.getDate()}
                  </ThemedText>
                </View>
                {hasEvent ? <View style={[styles.eventDot, { backgroundColor: colors.text }]} /> : <View style={styles.eventDotSpace} />}
              </View>
            );
          })}
        </View>
      </View>

      <View>
        <SectionLabel>{t('prayer.calendar.thisMonth')}</SectionLabel>
        {events.map((e, i) => (
          <ListRow
            key={e.en}
            title={e.en}
            subtitle={t('prayer.calendar.eventDate', {
              day: e.day,
              month: HIJRI_MONTHS[e.month - 1].en,
              date: days[e.day - 1] ? longDate(days[e.day - 1]) : '',
            })}
            trailing={<ThemedText themeColor="textSecondary" style={styles.eventAr}>{e.ar}</ThemedText>}
            last={i === events.length - 1}
          />
        ))}
        <ListRow
          title={t('prayer.calendar.whiteDays')}
          subtitle={t('prayer.calendar.whiteDaysSub', { month: monthName })}
          trailing={<ThemedText themeColor="textSecondary" style={styles.eventAr}>الأيام البيض</ThemedText>}
          last
        />
      </View>
      <Txt kind="caption" muted>
        {t('prayer.calendar.note')}
      </Txt>
    </ToolScroll>
  );
}

// ---- 99 Names ----------------------------------------------------------------------------------

export function NamesScreen() {
  const colors = useTheme();
  const { t } = useT();
  return (
    <ToolList
      title={t('prayer.names.title')}
      leading="menu"
      data={NAMES}
      keyExtractor={(n) => String(n.n)}
      contentContainerStyle={styles.namesList}
      renderItem={({ item: n }) => (
        <View style={[styles.nameRow, { borderBottomColor: colors.divider }]} accessible>
          <ThemedText themeColor="textSecondary" style={[Type.caption, styles.nameNumber]}>
            {n.n}
          </ThemedText>
          <View style={styles.nameText}>
            <ThemedText style={styles.nameTr}>{n.tr}</ThemedText>
            <ThemedText themeColor="textSecondary" numberOfLines={1} style={Type.caption}>
              {n.en}
            </ThemedText>
          </View>
          <ThemedText style={[styles.nameAr, { color: colors.pageText }]}>{n.ar}</ThemedText>
        </View>
      )}
      ListHeaderComponent={
        <Txt kind="small" muted style={styles.namesIntro}>
          “Allah has ninety-nine names; whoever learns them will enter Paradise.” (Bukhari and Muslim)
        </Txt>
      }
    />
  );
}

// ---- Zakat -------------------------------------------------------------------------------------

/** Nisab thresholds in grams. */
const GOLD_NISAB_G = 85;
const SILVER_NISAB_G = 595;

export function ZakatScreen() {
  const colors = useTheme();
  const { t, tag } = useT();
  const [values, setValues] = useState({ cash: '', gold: '', silver: '', investments: '', receivable: '', debts: '', goldPrice: '', silverPrice: '' });
  const [basis, setBasis] = useState<'gold' | 'silver'>('gold');
  const num = (s: string) => Math.max(0, Number(s.replace(/,/g, '')) || 0);

  const assets = num(values.cash) + num(values.gold) + num(values.silver) + num(values.investments) + num(values.receivable);
  const net = Math.max(0, assets - num(values.debts));
  const price = basis === 'gold' ? num(values.goldPrice) : num(values.silverPrice);
  const nisab = price * (basis === 'gold' ? GOLD_NISAB_G : SILVER_NISAB_G);
  const due = nisab > 0 && net >= nisab ? net * 0.025 : 0;
  const fmt = (n: number) => n.toLocaleString(tag, { maximumFractionDigits: 2 });

  const field = (key: keyof typeof values, label: string, hint?: string) => (
    <View key={key} style={[styles.field, { borderBottomColor: colors.divider }]}>
      <View style={styles.fieldText}>
        <ThemedText style={styles.fieldLabel}>{label}</ThemedText>
        {hint ? (
          <ThemedText themeColor="textSecondary" style={Type.caption}>
            {hint}
          </ThemedText>
        ) : null}
      </View>
      <TextInput
        value={values[key]}
        onChangeText={(text) => setValues((v) => ({ ...v, [key]: text }))}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={colors.textTertiary}
        style={[styles.amount, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface }]}
        accessibilityLabel={label}
      />
    </View>
  );

  return (
    <ToolScroll title={t('prayer.zakat.title')} subtitle={t('prayer.zakat.subtitle')} leading="menu">
      {/* The result, big, like the Khatmah percentage. */}
      <View style={styles.zakatResult}>
        <Txt kind="caption" muted>
          {t('prayer.zakat.due')}
        </Txt>
        <ThemedText style={styles.zakatAmount}>{fmt(due)}</ThemedText>
        <Txt kind="small" muted>
          {nisab === 0
            ? t(basis === 'gold' ? 'prayer.zakat.enterPrice.gold' : 'prayer.zakat.enterPrice.silver')
            : t(net >= nisab ? 'prayer.zakat.above' : 'prayer.zakat.below', { net: fmt(net), nisab: fmt(nisab) })}
        </Txt>
      </View>

      <View>
        <SectionLabel>{t('prayer.zakat.basis')}</SectionLabel>
        <View style={styles.chipsRow}>
          <Chip label={t('prayer.zakat.goldChip', { g: GOLD_NISAB_G })} selected={basis === 'gold'} onPress={() => setBasis('gold')} />
          <Chip label={t('prayer.zakat.silverChip', { g: SILVER_NISAB_G })} selected={basis === 'silver'} onPress={() => setBasis('silver')} />
        </View>
        {basis === 'gold'
          ? field('goldPrice', t('prayer.zakat.goldPrice'), t('prayer.zakat.priceHint'))
          : field('silverPrice', t('prayer.zakat.silverPrice'), t('prayer.zakat.priceHint'))}
      </View>

      <View>
        <SectionLabel>{t('prayer.zakat.wealth')}</SectionLabel>
        {field('cash', t('prayer.zakat.cash'))}
        {field('gold', t('prayer.zakat.gold'), t('prayer.zakat.goldHint'))}
        {field('silver', t('prayer.zakat.silver'), t('prayer.zakat.silverHint'))}
        {field('investments', t('prayer.zakat.investments'))}
        {field('receivable', t('prayer.zakat.receivable'), t('prayer.zakat.receivableHint'))}
      </View>
      <View>
        <SectionLabel>{t('prayer.zakat.deduct')}</SectionLabel>
        {field('debts', t('prayer.zakat.debts'))}
      </View>
      <Txt kind="caption" muted>
        {t('prayer.zakat.note')}
      </Txt>
    </ToolScroll>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexGrow: { flexGrow: 1, minHeight: 24 },
  stretch: { alignSelf: 'stretch' },
  centerText: { textAlign: 'center' },
  heading: { fontSize: 22, lineHeight: 28, letterSpacing: -0.5 },
  // Tasbih
  screen: { flex: 1 },
  header: { paddingHorizontal: 10 },
  tasbihBody: { flexGrow: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 40 },
  phraseAr: { fontSize: 36, lineHeight: 64, textAlign: 'center' },
  phraseEn: { marginTop: 6, fontSize: 20, lineHeight: 28, fontWeight: '500', letterSpacing: -0.2, textAlign: 'center' },
  tapArea: { marginTop: 40, marginBottom: 18 },
  tapCircle: { width: 264, height: 264, borderRadius: 132, alignItems: 'center', justifyContent: 'center' },
  bigCount: { fontSize: 96, lineHeight: 100, fontWeight: '600', letterSpacing: -4, fontVariant: ['tabular-nums'] },
  phraseScroll: { alignSelf: 'stretch', flexGrow: 0, marginTop: 12 },
  phraseRow: { gap: 8 },
  tasbihFoot: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20, paddingTop: 14, borderTopWidth: 1 },
  // Khatmah
  khatmahTop: { paddingTop: 8 },
  percent: { marginTop: 6, fontSize: 64, lineHeight: 68, fontWeight: '600', letterSpacing: -2.5, fontVariant: ['tabular-nums'] },
  track: { marginTop: 22, height: 2, overflow: 'hidden' },
  trackFill: { height: 2 },
  todayPages: { marginTop: 4, fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.5 },
  khatmahActions: { flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 22 },
  readButton: { paddingHorizontal: 26 },
  markDone: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayCell: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  endPlan: { alignSelf: 'center', padding: 8 },
  // Calendar
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -10 },
  monthTitle: { flex: 1, alignItems: 'center' },
  monthName: { fontSize: 22, lineHeight: 28, fontWeight: '600', letterSpacing: -0.5, textAlign: 'center' },
  weekRow: { flexDirection: 'row' },
  // Just under a seventh so seven always fit on a row despite rounding.
  weekday: { width: '14.28%', textAlign: 'center' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayBox: { width: '14.28%', aspectRatio: 0.82, alignItems: 'center', justifyContent: 'center' },
  dayCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumber: { fontSize: 15, lineHeight: 18, fontWeight: '400' },
  strong: { fontWeight: '600' },
  gregDay: { fontSize: 9, lineHeight: 11 },
  eventDot: { width: 4, height: 4, borderRadius: 2, marginTop: 3 },
  eventDotSpace: { height: 7 },
  eventAr: { fontSize: 15 },
  // Names
  namesList: { paddingHorizontal: 24, paddingBottom: 48 },
  namesIntro: { marginBottom: 6 },
  nameRow: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1 },
  nameNumber: { width: 22, fontVariant: ['tabular-nums'] },
  nameText: { flex: 1, minWidth: 0, gap: 2 },
  nameTr: { fontSize: 17, lineHeight: 22, fontWeight: '500', letterSpacing: -0.2 },
  nameAr: { fontSize: 24, lineHeight: 44 },
  // Zakat
  zakatResult: { paddingTop: 8, gap: 2 },
  zakatAmount: { fontSize: 64, lineHeight: 68, fontWeight: '600', letterSpacing: -2.5, fontVariant: ['tabular-nums'] },
  chipsRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 10, borderBottomWidth: 1 },
  fieldText: { flex: 1, gap: 2 },
  fieldLabel: { fontSize: 17, lineHeight: 22, fontWeight: '500', letterSpacing: -0.2 },
  amount: {
    width: 130,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontFamily: Manrope.medium,
    fontSize: 16,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
