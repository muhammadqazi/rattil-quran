import * as Haptics from 'expo-haptics';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { playerState, playSurah, stop } from '@/audio/player';
import { preferredReciterId, TIMED_RECITERS, type Reciter } from '@/audio/reciters';
import { Icon, type IconName } from '@/components/icon';
import { LanguageList } from '@/components/language-list';
import { Loader } from '@/components/loader';
import { LogoMark } from '@/components/logo-mark';
import { ThemedText } from '@/components/themed-text';
import { Chip, IconButton, Panel, PillButton, Sheet, StepBar, Txt, Type } from '@/components/ui';
import { Manrope, MaxColumnWidth } from '@/constants/theme';
import { getBasmalaCodes, getVerse } from '@/data/quran-db';
import { downloadTranslation, TRANSLATIONS, translationById, translationState } from '@/data/translations';
import { useTheme } from '@/hooks/use-theme';
import { LANGUAGE_INFO, useT } from '@/i18n';
import { VerseText } from '@/screens/home/verse-text';
import { CITIES, locateDevice, place, type Place } from '@/tools/location';
import { formatClock, formatCountdown, methodName, prayerName, prayerSettings, prayerTimesFor, resolvedMethod, SALAH } from '@/tools/prayer';
import { askForNotificationsOnce, reminderSettings, rescheduleReminders } from '@/tools/reminders';
import { onboardingDone } from '@/utils/onboarding';
import { READING_MODES, readingMode, translationId, type ReadingMode } from '@/utils/reader-prefs';

/** Home Screen widgets exist on iOS and Android only, so the widget step is skipped elsewhere. */
const SHOW_WIDGETS = Platform.OS === 'ios' || Platform.OS === 'android';
type StepId = 'permissions' | 'reading' | 'translation' | 'reciter' | 'prayer' | 'widgets' | 'ready';
const STEPS: readonly StepId[] = [
  'permissions',
  'reading',
  'translation',
  'reciter',
  'prayer',
  ...(SHOW_WIDGETS ? (['widgets'] as const) : []),
  'ready',
];
const LAST = STEPS.length - 1;

const haptic = () => Haptics.selectionAsync().catch(() => {});

/**
 * First-launch walkthrough, shown over the app as the splash dissolves. Step 1 explains the two
 * permissions and asks for both (location, then notifications) when Continue is tapped; every
 * later step sets the real preference, so finishing means the app is already set up.
 */
export function Onboarding({ introDone }: { introDone: boolean }) {
  const colors = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [sample, setSample] = useState<string | null>(null);
  // Replayed from Settings (no splash in front): fade in instead of appearing at once.
  const [replay] = useState(introDone);
  const presence = useSharedValue(replay ? 0 : 1);

  useEffect(() => {
    if (replay) presence.set(withTiming(1, { duration: 350 }));
  }, [presence, replay]);

  const go = useCallback(
    (i: number) => {
      haptic();
      // A reciter sample stops once you move on.
      if (sample && STEPS[i] !== 'reciter') {
        stop();
        setSample(null);
      }
      setIndex(i);
    },
    [sample],
  );

  const finish = useCallback(() => {
    if (sample) stop();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const done = () => onboardingDone.set(true);
    presence.set(
      withTiming(0, { duration: reduce ? 150 : 450, easing: Easing.bezier(0.23, 1, 0.32, 1) }, (ok) => {
        if (ok) scheduleOnRN(done);
      }),
    );
  }, [presence, reduce, sample]);

  // Android back steps backwards through the walkthrough.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (index === 0) return false;
      go(index - 1);
      return true;
    });
    return () => sub.remove();
  }, [go, index]);

  const rootStyle = useAnimatedStyle(() => ({ opacity: presence.get() }));
  const step = STEPS[index];
  const next = () => (index === LAST ? finish() : go(index + 1));
  const side = Math.max(24, (width - MaxColumnWidth) / 2);

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        styles.root,
        { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom + 12, paddingHorizontal: side },
        rootStyle,
      ]}
      pointerEvents={introDone || replay ? 'auto' : 'none'}
      accessibilityViewIsModal>
      <View style={styles.header}>
        {index > 0 ? (
          <View style={styles.back}>
            <IconButton icon="back" label={t('onb.back')} onPress={() => go(index - 1)} />
          </View>
        ) : null}
        <StepBar key={index} step={index + 1} total={STEPS.length} />
        {index === 0 ? (
          <LanguageButton />
        ) : index < LAST ? (
          <Pressable
            onPress={() => go(LAST)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t('onboarding.nav.skipLabel')}
            style={({ pressed }) => [styles.skip, pressed && styles.pressed]}>
            <ThemedText themeColor="textSecondary" style={Type.body}>
              {t('onboarding.nav.skip')}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>

      <Animated.View key={step} entering={reduce ? undefined : FadeIn.duration(220)} style={styles.flex}>
        {step === 'permissions' ? <PermissionsStep onNext={next} /> : null}
        {step === 'reading' ? <ReadingStep onNext={next} /> : null}
        {step === 'translation' ? <TranslationStep onNext={next} /> : null}
        {step === 'reciter' ? <ReciterStep onNext={next} sample={sample} setSample={setSample} /> : null}
        {step === 'prayer' ? <PrayerStep onNext={next} /> : null}
        {step === 'widgets' ? <WidgetsStep onNext={next} /> : null}
        {step === 'ready' ? <ReadyStep onNext={next} /> : null}
      </Animated.View>
    </Animated.View>
  );
}

type StepProps = { onNext: () => void };

/** Title, subtitle, the step's content, then the footer (an optional note and the pill). */
function Frame({
  title,
  subtitle,
  top,
  children,
  note,
  action,
  onAction,
  busy = false,
}: {
  title: string;
  subtitle?: string;
  top?: ReactNode;
  children?: ReactNode;
  note?: string;
  action?: string;
  onAction: () => void;
  busy?: boolean;
}) {
  const { t } = useT();
  return (
    <View style={styles.flex}>
      {top}
      <Txt kind="title" style={{ marginTop: top ? 22 : 28 }}>
        {title}
      </Txt>
      {subtitle ? (
        <Txt muted style={styles.subtitle}>
          {subtitle}
        </Txt>
      ) : null}
      <View style={styles.flex}>{children}</View>
      {note ? (
        <Txt kind="caption" muted style={styles.note}>
          {note}
        </Txt>
      ) : null}
      <PillButton label={action ?? t('onboarding.nav.continue')} onPress={onAction} disabled={busy} style={styles.footer} />
    </View>
  );
}

// ---- Language chip (step 1) ------------------------------------------------------------------

function LanguageButton() {
  const colors = useTheme();
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  const name = LANGUAGE_INFO[lang].name;
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('onb.language', { name })}
        style={({ pressed }) => [styles.langChip, { borderColor: colors.border }, pressed && styles.pressed]}>
        <Icon name="globe" size={16} color={colors.text} />
        <ThemedText style={Type.caption}>{name}</ThemedText>
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={t('onb.languageTitle')}>
        <LanguageList />
      </Sheet>
    </>
  );
}

// ---- 1. Permissions ------------------------------------------------------------------------

function PermissionsStep({ onNext }: StepProps) {
  const colors = useTheme();
  const { t } = useT();
  const [busy, setBusy] = useState(false);

  // Continue asks for both, one straight after the other: location, then notifications.
  const allow = async () => {
    if (busy) return;
    setBusy(true);
    await locateDevice().catch(() => null);
    await askForNotificationsOnce().catch(() => false);
    setBusy(false);
    onNext();
  };

  const rows: { icon: IconName; title: string; body: string }[] = [
    { icon: 'pin', title: t('onb.perm.location'), body: t('onb.perm.locationBody') },
    { icon: 'bell', title: t('onb.perm.notifications'), body: t('onb.perm.notificationsBody') },
  ];
  return (
    <Frame
      top={
        <View style={styles.permLogo}>
          <LogoMark height={44} />
        </View>
      }
      title={t('onb.perm.title')}
      subtitle={t('onb.perm.subtitle')}
      note={t('onb.perm.note')}
      onAction={allow}
      busy={busy}>
      <View style={styles.permList}>
        {rows.map((r) => (
          <View key={r.icon} style={[styles.permRow, { borderBottomColor: colors.divider }]}>
            <View style={[styles.circle, { borderColor: colors.border }]}>
              <Icon name={r.icon} size={20} color={colors.text} />
            </View>
            <View style={styles.permText}>
              <ThemedText style={styles.rowTitle}>{r.title}</ThemedText>
              <ThemedText themeColor="textSecondary" style={styles.permBody}>
                {r.body}
              </ThemedText>
            </View>
          </View>
        ))}
      </View>
      {busy ? <Loader style={styles.busy} /> : null}
    </Frame>
  );
}

// ---- 2. Reading style ----------------------------------------------------------------------

function ReadingStep({ onNext }: StepProps) {
  const colors = useTheme();
  const { t } = useT();
  const mode = readingMode.useValue();
  return (
    <Frame title={t('onboarding.reading.title')} subtitle={t('onboarding.reading.subtitle')} onAction={onNext}>
      <View style={styles.modes} accessibilityRole="radiogroup">
        {READING_MODES.map((m) => {
          const selected = mode === m.key;
          return (
            <Pressable
              key={m.key}
              onPress={() => {
                haptic();
                readingMode.set(m.key);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${m.title}, ${m.subtitle}`}
              style={[styles.mode, { borderColor: selected ? colors.text : colors.border }]}>
              <ModeArt mode={m.key} />
              <View style={styles.flex}>
                <ThemedText style={styles.rowTitle}>{m.title}</ThemedText>
                <ThemedText themeColor="textSecondary" style={Type.small}>
                  {m.subtitle}
                </ThemedText>
              </View>
              <Radio selected={selected} />
            </Pressable>
          );
        })}
      </View>
    </Frame>
  );
}

/** A tiny page: lines of Arabic (grey), and in the translated modes lighter lines of meaning. */
function ModeArt({ mode }: { mode: ReadingMode }) {
  const colors = useTheme();
  const lines: [arabic: boolean, width: number][] =
    mode === 'mushaf'
      ? [...Array.from({ length: 8 }, () => [true, 100] as [boolean, number]), [true, 60]]
      : mode === 'page'
        ? [[true, 100], [true, 100], [true, 100], [true, 100], [true, 100], [true, 70], [false, 100], [false, 100], [false, 60]]
        : [[true, 100], [true, 70], [false, 100], [false, 60], [true, 100], [true, 50], [false, 100], [false, 80]];
  return (
    <View style={[styles.art, { borderColor: colors.border }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {lines.map(([arabic, w], i) => (
        <View key={i} style={[styles.artLine, { width: `${w}%`, backgroundColor: arabic ? colors.textSecondary : colors.border }]} />
      ))}
    </View>
  );
}

function Radio({ selected }: { selected: boolean }) {
  const colors = useTheme();
  return selected ? (
    <View style={[styles.radio, { backgroundColor: colors.accent }]}>
      <Icon name="check" size={14} color={colors.onAccent} />
    </View>
  ) : (
    <View style={[styles.radio, { borderWidth: 1, borderColor: colors.border }]} />
  );
}

// ---- 3. Translation ------------------------------------------------------------------------

const LANGUAGES = [...new Set(TRANSLATIONS.map((tr) => tr.language))];

function TranslationStep({ onNext }: StepProps) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t } = useT();
  const current = translationId.useValue();
  const state = translationState.useValue();
  const [language, setLanguage] = useState(translationById(current).language);
  const options = TRANSLATIONS.filter((o) => o.language === language);

  const choose = (id: number) => {
    haptic();
    translationId.set(id);
    downloadTranslation(db, id).catch(() => {});
  };

  return (
    <Frame title={t('onboarding.translation.title')} subtitle={t('onb.translation.subtitle')} onAction={onNext}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.langStrip} contentContainerStyle={styles.chips}>
        {LANGUAGES.map((l) => (
          <Chip key={l} label={l} selected={l === language} onPress={() => setLanguage(l)} />
        ))}
      </ScrollView>
      <ScrollView showsVerticalScrollIndicator={false} style={styles.flex} accessibilityRole="radiogroup">
        {options.map((o) => {
          const selected = o.id === current;
          const status = state.downloading.has(o.id)
            ? t('onboarding.translation.downloading')
            : state.ready.has(o.id)
              ? t('onboarding.translation.ready')
              : null;
          return (
            <Pressable
              key={o.id}
              onPress={() => choose(o.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={status && selected ? `${o.name}, ${status}` : o.name}
              style={({ pressed }) => [styles.listRow, { borderBottomColor: colors.divider }, pressed && styles.pressed]}>
              <View style={styles.flex}>
                <ThemedText style={styles.optionTitle}>{o.name}</ThemedText>
                {selected && status ? <Txt kind="caption" muted>{status}</Txt> : null}
              </View>
              {selected && state.downloading.has(o.id) ? <Loader size={20} /> : <Radio selected={selected} />}
            </Pressable>
          );
        })}
      </ScrollView>
    </Frame>
  );
}

// ---- 4. Reciter ----------------------------------------------------------------------------

/** Bar heights of the little waveform (a fixed shape; it fills in as the sample plays). */
const WAVE = [10, 18, 28, 16, 34, 24, 12, 30, 40, 22, 14, 26, 36, 20, 12, 28, 38, 24, 16, 30, 18, 26, 12, 20];

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function ReciterStep({ onNext, sample, setSample }: StepProps & { sample: string | null; setSample: (id: string | null) => void }) {
  const colors = useTheme();
  const { t } = useT();
  const preferred = preferredReciterId.useValue();
  const player = playerState.useValue();
  const sampling = sample !== null && player.reciter?.id === sample;
  const progress = sampling && player.duration > 0 ? player.position / player.duration : 0;

  // Previewing doesn't change the choice; tapping the row does.
  const toggleSample = (r: Reciter) => {
    if (sample === r.id && player.reciter?.id === r.id && player.status !== 'error') {
      stop();
      setSample(null);
      return;
    }
    setSample(r.id);
    playSurah(r, 1);
  };

  return (
    <Frame title={t('onboarding.reciter.title')} subtitle={t('onboarding.reciter.subtitle')} onAction={onNext}>
      <View style={styles.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {WAVE.map((h, i) => (
          <View
            key={i}
            style={[styles.bar, { height: h, backgroundColor: i / WAVE.length < progress ? colors.text : colors.border }]}
          />
        ))}
        <Txt kind="caption" muted style={styles.waveLabel}>
          {t('onb.reciter.sample', { time: clock(sampling ? player.position : 0) })}
        </Txt>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} style={styles.flex} accessibilityRole="radiogroup">
        {TIMED_RECITERS.map((r) => {
          const selected = r.id === preferred;
          const isSample = sample === r.id && player.reciter?.id === r.id;
          const live = isSample && player.status !== 'idle' && player.status !== 'error';
          return (
            <View key={r.id} style={[styles.reciterRow, { borderBottomColor: colors.divider }]}>
              <Pressable
                onPress={() => toggleSample(r)}
                hitSlop={4}
                accessibilityRole="button"
                accessibilityLabel={t(live ? 'onboarding.reciter.stop' : 'onboarding.reciter.play', { name: r.name })}
                style={[styles.play, live ? { backgroundColor: colors.accent } : { borderWidth: 1, borderColor: colors.border }]}>
                {isSample && player.status === 'loading' ? (
                  <Loader size={18} color={colors.onAccent} />
                ) : (
                  <Icon name={live ? 'stop' : 'play'} size={14} color={live ? colors.onAccent : colors.text} />
                )}
              </Pressable>
              <Pressable
                onPress={() => {
                  haptic();
                  preferredReciterId.set(r.id);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${r.name}, ${r.style}`}
                style={styles.reciterChoice}>
                <View style={styles.flex}>
                  <ThemedText style={styles.optionTitle}>{r.name}</ThemedText>
                  <Txt kind="caption" muted>
                    {r.style}
                  </Txt>
                </View>
                <Radio selected={selected} />
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </Frame>
  );
}

// ---- 5. Prayer times -----------------------------------------------------------------------

const PRE_ALERTS = [0, 10, 15, 30] as const;

function PrayerStep({ onNext }: StepProps) {
  const colors = useTheme();
  const { t } = useT();
  const where = place.useValue();
  const settings = prayerSettings.useValue();
  const reminders = reminderSettings.useValue();
  const [choosing, setChoosing] = useState(false);
  const [locating, setLocating] = useState(false);
  const [denied, setDenied] = useState(false);
  const times = useMemo(() => (where ? prayerTimesFor(where, new Date(), settings) : null), [where, settings]);

  const locate = async () => {
    setLocating(true);
    const result = await locateDevice();
    setLocating(false);
    if (result.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setChoosing(false);
      rescheduleReminders().catch(() => {});
    } else setDenied(true);
  };
  const pickCity = (c: Place) => {
    haptic();
    place.set(c);
    setChoosing(false);
    rescheduleReminders().catch(() => {});
  };
  const setReminders = (fn: Parameters<typeof reminderSettings.set>[0]) => {
    haptic();
    reminderSettings.set(fn);
    rescheduleReminders().catch(() => {});
  };

  return (
    <Frame title={t('onb.prayer.title')} subtitle={t('onb.prayer.subtitle')} onAction={onNext}>
      <ScrollView showsVerticalScrollIndicator={false} style={styles.flex} contentContainerStyle={styles.prayerContent}>
        {where && times && !choosing ? (
          <>
            <Panel style={styles.placeCard}>
              <Icon name="pin" size={20} color={colors.text} />
              <View style={styles.flex}>
                <ThemedText style={styles.optionTitle} numberOfLines={1}>
                  {where.name}
                </ThemedText>
                <Txt kind="caption" muted numberOfLines={1}>
                  {t(where.source === 'device' ? 'onb.prayer.fromLocation' : 'onb.prayer.chosenCity')} · {methodName(resolvedMethod(settings, where))}
                </Txt>
              </View>
              <Pressable
                onPress={() => setChoosing(true)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.smallButton, { borderColor: colors.border }, pressed && styles.pressed]}>
                <ThemedText style={Type.caption}>{t('onboarding.prayer.change')}</ThemedText>
              </Pressable>
            </Panel>
            <View style={styles.times}>
              {SALAH.map((p) => {
                const on = reminders.prayers[p];
                return (
                  <View key={p} style={[styles.timeRow, { borderBottomColor: colors.divider }]}>
                    <ThemedText style={[styles.timeName, styles.flex]}>{prayerName(p)}</ThemedText>
                    <ThemedText themeColor="textSecondary" style={styles.timeValue}>
                      {formatClock(times[p])}
                    </ThemedText>
                    <View style={styles.bell}>
                      <IconButton
                        icon={on ? 'bell' : 'belloff'}
                        size={18}
                        color={on ? colors.text : colors.textSecondary}
                        label={t(on ? 'onb.prayer.adhanOn' : 'onb.prayer.adhanOff', { prayer: prayerName(p) })}
                        onPress={() => setReminders((r) => ({ ...r, prayers: { ...r.prayers, [p]: !on } }))}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
            <Txt kind="caption" muted style={styles.sectionLabel}>
              {t('onb.prayer.reminder')}
            </Txt>
            <View style={styles.chipsWrap}>
              {PRE_ALERTS.map((n) => (
                <Chip
                  key={n}
                  label={n ? t('onb.prayer.minutes', { n }) : t('onb.prayer.off')}
                  selected={reminders.preAlert === n}
                  onPress={() => setReminders((r) => ({ ...r, preAlert: n }))}
                />
              ))}
            </View>
          </>
        ) : (
          <>
            <View style={styles.placeChoices}>
              <PlaceChoice
                icon="locate"
                title={t('onboarding.prayer.useLocation')}
                meta={t('onb.prayer.currentLocation')}
                busy={locating}
                onPress={locate}
              />
              <PlaceChoice icon="globe" title={t('onboarding.prayer.chooseCity')} meta={t('onb.prayer.offline')} onPress={() => setChoosing(true)} />
            </View>
            {denied ? (
              <Txt kind="caption" muted style={styles.sectionLabel}>
                {t('onboarding.prayer.locationOff')}
              </Txt>
            ) : null}
            <View style={[styles.chipsWrap, { marginTop: 18 }]}>
              {CITIES.map((c) => (
                <Chip key={c.name} label={c.name} selected={where?.name === c.name} onPress={() => pickCity(c)} />
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </Frame>
  );
}

function PlaceChoice({ icon, title, meta, onPress, busy = false }: { icon: IconName; title: string; meta: string; onPress: () => void; busy?: boolean }) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      style={({ pressed }) => [styles.placeChoice, { borderColor: colors.border }, pressed && styles.pressed]}>
      {busy ? <Loader size={22} /> : <Icon name={icon} size={22} color={colors.text} />}
      <View style={{ gap: 4 }}>
        <ThemedText style={styles.optionTitle}>{title}</ThemedText>
        <Txt kind="caption" muted>
          {meta}
        </Txt>
      </View>
    </Pressable>
  );
}

// ---- 6. Widgets ------------------------------------------------------------------------------

const WIDGET_STEPS = Platform.select({
  android: ['onboarding.widgets.howHold', 'onboarding.widgets.howAndroidTap', 'onboarding.widgets.howAndroidFind'] as const,
  default: ['onboarding.widgets.howHold', 'onboarding.widgets.howIosEdit', 'onboarding.widgets.howIosSearch'] as const,
});

const ANDROID_WIDGETS = [
  { name: 'NextPrayer', labelKey: 'onboarding.widgets.addNextPrayer' },
  { name: 'VerseOfDay', labelKey: 'onboarding.widgets.addVerse' },
] as const;

/** The verse the widget preview shows: "So, surely with hardship comes ease." (94:5) */
const SAMPLE_VERSE = '94:5';

/**
 * The two Home Screen widgets as they'll look, and how to add one. Android can add one from
 * here (the launcher asks to confirm); iOS only lets people do it themselves.
 */
function WidgetsStep({ onNext }: StepProps) {
  const db = useSQLiteContext();
  const colors = useTheme();
  const { t, tag } = useT();
  const [canPin, setCanPin] = useState(Platform.OS === 'android');
  const pin = async (widgetName: string) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requestPinWidget } = require('react-native-android-widget') as typeof import('react-native-android-widget');
    if (!(await requestPinWidget({ widgetName }).catch(() => false))) setCanPin(false);
  };
  const where = place.useValue();
  const verse = useMemo(() => getVerse(db, SAMPLE_VERSE), [db]);
  const now = new Date();
  const upcoming = useMemo(() => {
    if (!where) return null;
    const at = new Date();
    const times = prayerTimesFor(where, at, prayerSettings.get());
    const p = SALAH.find((x) => times[x] > at) ?? 'fajr';
    return { p, at: times[p] };
  }, [where]);

  return (
    <Frame title={t('onboarding.widgets.title')} subtitle={t('onboarding.widgets.subtitle')} onAction={onNext}>
      <View style={styles.widgets} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[styles.widget, styles.widgetSquare, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Txt kind="tiny" muted>
            {t('onb.widgets.nextPrayer')}
          </Txt>
          <ThemedText style={styles.widgetName}>{prayerName(upcoming?.p ?? 'maghrib')}</ThemedText>
          {upcoming ? <ThemedText style={styles.widgetTime}>{formatClock(upcoming.at)}</ThemedText> : null}
          {upcoming ? (
            <Txt kind="caption" muted numberOfLines={1} style={styles.widgetFoot}>
              {t('home.prayerIn', { time: formatCountdown(upcoming.at.getTime() - now.getTime()) })} · {where?.name}
            </Txt>
          ) : null}
        </View>
        <View style={[styles.widget, styles.flex, styles.widgetVerse, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Txt kind="tiny" muted>
            {t('onb.widgets.verseOfDay')}
          </Txt>
          <VerseText glyphs={verse.glyphs} text={verse.text} fontSize={17} lineHeight={34} align="right" />
          <Txt kind="tiny" muted>
            {verse.surah.name} {SAMPLE_VERSE}
          </Txt>
        </View>
      </View>
      {canPin ? (
        <View style={styles.widgetButtons}>
          {ANDROID_WIDGETS.map((w) => (
            <PillButton key={w.name} variant="outline" icon="plus" height={52} label={t(w.labelKey)} onPress={() => pin(w.name)} />
          ))}
        </View>
      ) : (
        <View style={styles.widgetButtons}>
          {WIDGET_STEPS.map((key, k) => (
            <View key={key} style={styles.howRow}>
              <View style={[styles.howNum, { borderColor: colors.border }]}>
                <ThemedText style={Type.caption}>{(k + 1).toLocaleString(tag)}</ThemedText>
              </View>
              <ThemedText style={[Type.small, styles.flex]}>{t(key)}</ThemedText>
            </View>
          ))}
        </View>
      )}
    </Frame>
  );
}

// ---- 7. Ready ------------------------------------------------------------------------------

function ReadyStep({ onNext }: StepProps) {
  const db = useSQLiteContext();
  const { t } = useT();
  const mode = readingMode.useValue();
  const translation = translationById(translationId.useValue());
  const reciter = TIMED_RECITERS.find((r) => r.id === preferredReciterId.useValue());
  const reminders = reminderSettings.useValue();
  const basmala = useMemo(() => getBasmalaCodes(db), [db]);
  const basmalaText = useMemo(() => getVerse(db, '1:1').text, [db]);

  const modeTitle = READING_MODES.find((m) => m.key === mode)?.title ?? '';
  const alerts = SALAH.some((p) => reminders.prayers[p])
    ? reminders.preAlert
      ? t('onb.ready.alertsBefore', { n: reminders.preAlert })
      : t('onb.ready.alertsOn')
    : null;
  const choices = [mode === 'mushaf' ? null : translation.name, reciter?.name, alerts].filter(Boolean).join(' · ');

  return (
    <View style={styles.flex}>
      <View style={styles.ready}>
        <VerseText
          glyphs={[{ page: 1, code: basmala }]}
          text={basmalaText}
          fontSize={30}
          lineHeight={64}
          accessibilityLabel={t('onboarding.ready.basmalaLabel')}
        />
        <Txt kind="title" style={styles.readyTitle}>
          {t('onboarding.ready.title')}
        </Txt>
        <Txt muted style={styles.readySummary}>
          {`${modeTitle}\n${choices}`}
        </Txt>
      </View>
      <Txt kind="caption" muted style={styles.note}>
        {t('onboarding.ready.note')}
      </Txt>
      <PillButton label={t('onboarding.nav.begin')} onPress={onNext} style={styles.footer} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 50 },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  header: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { marginStart: -10, marginEnd: -6 },
  skip: { paddingHorizontal: 4 },
  langChip: { height: 36, paddingStart: 10, paddingEnd: 12, borderRadius: 18, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  subtitle: { marginTop: 10 },
  note: { textAlign: 'center', marginBottom: 14 },
  footer: { marginTop: 12 },
  busy: { alignSelf: 'center', marginTop: 16 },

  permLogo: { marginTop: 36, flexDirection: 'row' },
  permList: { marginTop: 18 },
  permRow: { flexDirection: 'row', gap: 16, paddingVertical: 18, borderBottomWidth: 1 },
  permText: { flex: 1, gap: 4 },
  permBody: { fontSize: 14, lineHeight: 21 },
  circle: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: Manrope.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  optionTitle: { fontFamily: Manrope.semibold, fontSize: 16, lineHeight: 22 },

  modes: { marginTop: 24, gap: 12 },
  mode: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 14, paddingStart: 14, paddingEnd: 16, borderRadius: 20, borderWidth: 1 },
  art: { width: 60, height: 78, borderRadius: 10, borderWidth: 1, paddingVertical: 9, paddingHorizontal: 8, gap: 4 },
  artLine: { height: 3, borderRadius: 2 },
  radio: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },

  langStrip: { flexGrow: 0, marginTop: 22, marginHorizontal: -24 },
  chips: { gap: 8, paddingHorizontal: 24 },
  listRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1 },

  wave: { marginTop: 20, height: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { width: 4, borderRadius: 2 },
  waveLabel: { marginStart: 10 },
  reciterRow: { height: 66, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1 },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  reciterChoice: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'center', gap: 12 },

  prayerContent: { paddingTop: 22, paddingBottom: 8 },
  placeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderWidth: 0 },
  smallButton: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, justifyContent: 'center' },
  times: { marginTop: 8 },
  timeRow: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1 },
  timeName: { fontFamily: Manrope.medium, fontSize: 16, lineHeight: 22 },
  timeValue: { fontSize: 16, lineHeight: 22 },
  bell: { marginEnd: -10 },
  sectionLabel: { marginTop: 24 },
  chipsWrap: { marginTop: 12, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  placeChoices: { flexDirection: 'row', gap: 12 },
  placeChoice: { flex: 1, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 16, borderRadius: 20, borderWidth: 1, gap: 22 },

  widgets: { marginTop: 26, flexDirection: 'row', gap: 14 },
  widget: { height: 150, borderRadius: 24, borderWidth: 1, padding: 16 },
  widgetSquare: { width: 150 },
  widgetVerse: { padding: 14, justifyContent: 'space-between' },
  widgetName: { marginTop: 10, fontFamily: Manrope.semibold, fontSize: 26, lineHeight: 30, letterSpacing: -0.6 },
  widgetTime: { fontFamily: Manrope.medium, fontSize: 15, lineHeight: 20 },
  widgetFoot: { marginTop: 'auto', fontSize: 12, lineHeight: 16 },
  widgetButtons: { marginTop: 22, gap: 10 },
  howRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  howNum: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },

  ready: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  readyTitle: { marginTop: 28, textAlign: 'center' },
  readySummary: { marginTop: 10, textAlign: 'center' },
});
