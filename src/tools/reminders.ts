import * as Notifications from 'expo-notifications';
import { useMemo } from 'react';
import { Alert, Platform } from 'react-native';

import { appLanguage, t, type Key } from '@/i18n';
import { looksLikeCoordinates, place } from '@/tools/location';
import { PRAYER_LABELS, prayerSettings, prayerTimesFor, SALAH, formatClock, type PrayerName } from '@/tools/prayer';
import { ramadanCalendar, timetable } from '@/tools/ramadan';
import { createPersistedState } from '@/utils/persisted-state';
import { createStore } from '@/utils/store';

import { canScheduleExactAlarms, openExactAlarmSettings } from '../../modules/exact-alarms';

/**
 * Every local notification the app sends, rebuilt from the settings whenever they change
 * and each time the app opens (prayer times shift daily, so they're scheduled ahead).
 */
export type TimeOfDay = { hour: number; minute: number };
export type DailyReminder = TimeOfDay & { on: boolean };
/** Sounds for prayer alerts (bundled in assets/sounds, each under iOS's 30-second limit). */
const sound = <const I extends string>(id: I) => ({
  id,
  /** In the app's language, read when shown. */
  get title() {
    return t(`notify.sound.${id}.title` as Key);
  },
  get subtitle() {
    return t(`notify.sound.${id}.subtitle` as Key);
  },
});
export const ALERT_SOUNDS = [
  sound('adhan_makkah'),
  sound('adhan_aleppo'),
  sound('adhan_aaqib'),
  sound('takbir'),
  sound('rattil_chime'),
  sound('default'),
] as const;
export type AlertSound = (typeof ALERT_SOUNDS)[number]['id'];

const isAlertSound = (v: unknown): v is AlertSound => ALERT_SOUNDS.some((s) => s.id === v);
/** Android fixes a channel's sound when it's created, so each sound has its own channel. */
const prayerChannel = (sound: AlertSound) => `prayer-${sound}`;
const soundFile = (sound: AlertSound) => (sound === 'default' ? 'default' : `${sound}.wav`);

export type ReminderSettings = {
  prayers: Record<PrayerName, boolean>;
  /** Extra heads-up before each enabled prayer, in minutes (0 = none). */
  preAlert: 0 | 10 | 15 | 30;
  /** Sound for prayer alerts. */
  sound: AlertSound;
  morningAthkar: DailyReminder;
  eveningAthkar: DailyReminder;
  kahf: DailyReminder;
  khatmah: DailyReminder;
  dailyVerse: DailyReminder;
  /** In Ramadan: a reminder before Suhoor ends (minutes before Fajr), and one at Iftar. */
  suhoor: { on: boolean; minutes: 15 | 30 | 45 | 60 };
  iftar: { on: boolean };
};

const DEFAULTS: ReminderSettings = {
  // All five prayers on, with a heads-up 15 minutes before, from the first launch.
  prayers: { fajr: true, sunrise: false, dhuhr: true, asr: true, maghrib: true, isha: true },
  preAlert: 15,
  sound: 'adhan_makkah',
  morningAthkar: { on: false, hour: 6, minute: 30 },
  eveningAthkar: { on: false, hour: 17, minute: 30 },
  kahf: { on: false, hour: 10, minute: 0 },
  khatmah: { on: false, hour: 20, minute: 0 },
  dailyVerse: { on: false, hour: 8, minute: 0 },
  suhoor: { on: false, minutes: 30 },
  iftar: { on: false },
};

const stored = createPersistedState<Partial<ReminderSettings>>(
  'reminders',
  DEFAULTS,
  (v): v is Partial<ReminderSettings> => typeof v === 'object' && v !== null && 'prayers' in v,
);

const withDefaults = (s: Partial<ReminderSettings>): ReminderSettings => {
  const merged = { ...DEFAULTS, ...s };
  // Older versions saved 'chime'.
  if (!isAlertSound(merged.sound)) merged.sound = (merged.sound as string) === 'chime' ? 'rattil_chime' : DEFAULTS.sound;
  return merged;
};

/** Reminder settings, with defaults filled in for anything saved by an older version. */
export const reminderSettings = {
  get: (): ReminderSettings => withDefaults(stored.get()),
  set: (fn: (r: ReminderSettings) => ReminderSettings) => stored.set((s) => fn(withDefaults(s))),
  useValue: function useReminderSettings(): ReminderSettings {
    const value = stored.useValue();
    return useMemo(() => withDefaults(value), [value]);
  },
};

/** iOS keeps at most 64 pending notifications per app; stay under it. */
const MAX_PENDING = 60;
/** Never schedule prayer alerts further ahead than this. */
const MAX_PRAYER_DAYS = 30;
const CHANNELS = {
  preAlert: 'pre-alert',
  reminders: 'reminders',
} as const;

/** A verse for the daily-verse reminder; supplied by the app (it needs the Quran database). */
let pickVerse: ((day: number) => { title: string; body: string; page: number }) | null = null;
export function setDailyVersePicker(fn: typeof pickVerse) {
  pickVerse = fn;
}

export type UpcomingAlert = { title: string; at: Date };
/** What the last scheduling run set up, soonest first (shown in the Alerts tab). */
export const upcomingAlerts = createStore<{ alerts: UpcomingAlert[]; prayerDays: number; total: number }>({
  alerts: [],
  prayerDays: 0,
  total: 0,
});

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/** Android needs its channels before asking for permission (and channel sounds are fixed). */
async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  for (const sound of ALERT_SOUNDS) {
    await Notifications.setNotificationChannelAsync(prayerChannel(sound.id), {
      name: t('notify.channel.prayer', { sound: sound.title }),
      importance: Notifications.AndroidImportance.MAX,
      sound: sound.id === 'default' ? undefined : soundFile(sound.id),
      vibrationPattern: [0, 250, 150, 250],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
  await Notifications.setNotificationChannelAsync(CHANNELS.preAlert, {
    name: t('notify.channel.preAlert'),
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'rattil_chime.wav',
  });
  await Notifications.setNotificationChannelAsync(CHANNELS.reminders, {
    name: t('notify.channel.reminders'),
    importance: Notifications.AndroidImportance.HIGH,
  });
}

/** Asks once for permission to notify; true when allowed. */
export async function ensureNotificationPermission(): Promise<boolean> {
  await ensureChannels();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return asked.granted;
}

/** Whether prayer alerts can fire on the exact minute (Android's "Alarms & reminders"). */
export { canScheduleExactAlarms };

let running: Promise<number> | null = null;
let again = false;

/** Cancels and re-creates all reminders; returns how many are now scheduled. */
export function rescheduleReminders(): Promise<number> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let count = 0;
    do {
      again = false;
      try {
        count = await schedule();
      } catch (err) {
        if (__DEV__) console.warn('Scheduling reminders failed', err);
      }
    } while (again);
    return count;
  })().finally(() => {
    running = null;
  });
  return running;
}

type Job = Notifications.NotificationRequestInput & { at: Date };

/** Arabic on its own line, marked right-to-left so iOS doesn't reorder it inside English text. */
const rtl = (ar: string) => `\u2067${ar}\u2069`;
/** The body, then the Arabic name on its own line (left out when the app already speaks Arabic). */
const withArabic = (body: string, ar: string) => (appLanguage.get() === 'ar' ? body : `${body}\n${rtl(ar)}`);

const nextDaily = (r: TimeOfDay, now: Date) => {
  const d = new Date(now);
  d.setHours(r.hour, r.minute, 0, 0);
  if (d <= now) d.setDate(d.getDate() + 1);
  return d;
};

const nextFriday = (r: TimeOfDay, now: Date) => {
  const d = new Date(now);
  d.setHours(r.hour, r.minute, 0, 0);
  while (d.getDay() !== 5 || d <= now) d.setDate(d.getDate() + 1);
  return d;
};

async function schedule(): Promise<number> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const s = reminderSettings.get();
  const prayersOn = SALAH.filter((p) => s.prayers[p]);
  const dailies = [s.morningAthkar, s.eveningAthkar, s.kahf, s.khatmah].filter((r) => r.on).length;
  const anyOn = prayersOn.length > 0 || dailies > 0 || s.dailyVerse.on || s.suhoor.on || s.iftar.on;
  if (!anyOn) {
    upcomingAlerts.set({ alerts: [], prayerDays: 0, total: 0 });
    return 0;
  }
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) {
    upcomingAlerts.set({ alerts: [], prayerDays: 0, total: 0 });
    return 0;
  }
  await ensureChannels();

  const now = new Date();
  const jobs: Job[] = [];
  const reminderChannel = CHANNELS.reminders;

  // ---- Repeating reminders (one pending notification each) -------------------------------
  const daily = (r: DailyReminder, title: string, body: string, url: string) => {
    if (!r.on) return;
    jobs.push({
      at: nextDaily(r, now),
      content: { title, body, sound: true, data: { url } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: r.hour, minute: r.minute, channelId: reminderChannel },
    });
  };
  daily(s.morningAthkar, t('notify.morning.title'), withArabic(t('notify.morning.body'), 'أذكار الصباح'), '/athkar/27');
  daily(s.eveningAthkar, t('notify.evening.title'), withArabic(t('notify.evening.body'), 'أذكار المساء'), '/athkar/27');
  daily(s.khatmah, t('notify.khatmah.title'), t('notify.khatmah.body'), '/khatmah');
  if (s.kahf.on) {
    jobs.push({
      at: nextFriday(s.kahf, now),
      content: {
        title: t('notify.kahf.title'),
        body: t('notify.kahf.body'),
        sound: true,
        data: { url: '/reader?page=293' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: 6, // Friday (1 = Sunday)
        hour: s.kahf.hour,
        minute: s.kahf.minute,
        channelId: reminderChannel,
      },
    });
  }

  // ---- Verse of the day: a different verse each day for the coming week ------------------
  if (s.dailyVerse.on && pickVerse) {
    for (let d = 0; d < 7; d++) {
      const at = new Date(now);
      at.setDate(at.getDate() + d);
      at.setHours(s.dailyVerse.hour, s.dailyVerse.minute, 0, 0);
      if (at <= now) continue;
      const v = pickVerse(Math.floor(at.getTime() / 86_400_000));
      jobs.push({
        at,
        content: { title: v.title, body: v.body, sound: true, data: { url: `/reader?page=${v.page}` } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: reminderChannel },
      });
    }
  }

  // ---- Ramadan: before Suhoor ends, and at Iftar, for the coming days of the month ---------
  const where = place.get();
  // Never coordinates in a notification: a place that couldn't be named reads "your area".
  const placeName = where && looksLikeCoordinates(where.name) ? t('notify.yourArea') : (where?.name ?? '');
  if (where && (s.suhoor.on || s.iftar.on)) {
    const settings = prayerSettings.get();
    const cal = ramadanCalendar(now, 'none');
    const soon = timetable(cal, where, settings).filter((d) => d.iftar > now).slice(0, 10);
    for (const d of soon) {
      const before = new Date(d.suhoor.getTime() - s.suhoor.minutes * 60_000);
      if (s.suhoor.on && before > now) {
        jobs.push({
          at: before,
          content: {
            title: t('notify.suhoor.title', { minutes: s.suhoor.minutes }),
            body: withArabic(t('notify.suhoor.body', { day: d.day, time: formatClock(d.suhoor), place: placeName }), 'السحور'),
            sound: true,
            data: { url: '/ramadan' },
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: before, channelId: reminderChannel },
        });
      }
      if (s.iftar.on && d.iftar > now) {
        jobs.push({
          at: d.iftar,
          content: {
            title: t('notify.iftar.title', { time: formatClock(d.iftar) }),
            body: withArabic(t('notify.iftar.body', { day: d.day, place: placeName }), 'الإفطار'),
            sound: true,
            interruptionLevel: 'timeSensitive',
            data: { url: '/ramadan' },
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d.iftar, channelId: reminderChannel },
        });
      }
    }
  }

  // ---- Prayer alerts: as many days ahead as fit in what's left ---------------------------
  let prayerDays = 0;
  if (where && prayersOn.length) {
    const settings = prayerSettings.get();
    const perDay = prayersOn.length * (s.preAlert ? 2 : 1);
    const budget = MAX_PENDING - jobs.length - 1; // one slot for the "keep alerts coming" note
    const days = Math.min(MAX_PRAYER_DAYS, Math.floor(budget / perDay) + 1); // today is usually partly past
    const channelId = prayerChannel(s.sound);
    const sound = soundFile(s.sound);
    const prayerJobs: Job[] = [];

    for (let d = 0; d < days; d++) {
      const day = new Date(now);
      day.setDate(day.getDate() + d);
      const times = prayerTimesFor(where, day, settings);
      for (const p of prayersOn) {
        const at = times[p];
        const label = PRAYER_LABELS[p];
        if (s.preAlert) {
          const before = new Date(at.getTime() - s.preAlert * 60_000);
          if (before > now) {
            prayerJobs.push({
              at: before,
              content: {
                title: t('notify.pre.title', { prayer: label.en, minutes: s.preAlert }),
                body: withArabic(t('notify.pre.body', { prayer: label.en, time: formatClock(at), place: placeName }), label.ar),
                sound: 'rattil_chime.wav',
                data: { url: '/prayer' },
              },
              trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: before, channelId: CHANNELS.preAlert },
            });
          }
        }
        if (at > now) {
          prayerJobs.push({
            at,
            content: {
              title: t('notify.prayer.title', { prayer: label.en, time: formatClock(at) }),
              body: withArabic(t('notify.prayer.body', { prayer: label.en, place: placeName }), label.ar),
              sound,
              interruptionLevel: 'timeSensitive',
              data: { url: '/prayer' },
            },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId },
          });
        }
      }
    }

    prayerJobs.sort((a, b) => a.at.getTime() - b.at.getTime());
    const kept = prayerJobs.slice(0, Math.max(0, budget));
    jobs.push(...kept);
    const last = kept[kept.length - 1];
    if (last) {
      prayerDays = Math.round((last.at.getTime() - now.getTime()) / 86_400_000) + 1;
      // If the app isn't opened for a long time, say so instead of going silent.
      const at = new Date(last.at.getTime() + 10 * 60_000);
      jobs.push({
        at,
        content: {
          title: t('notify.topup.title'),
          body: t('notify.topup.body'),
          sound: true,
          data: { url: '/alerts' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: reminderChannel },
      });
    }
  }

  const final = jobs.slice(0, MAX_PENDING);
  for (const { at: _at, ...job } of final) await Notifications.scheduleNotificationAsync(job);

  upcomingAlerts.set({
    alerts: final
      .map((j) => ({ title: j.content.title ?? '', at: j.at }))
      .sort((a, b) => a.at.getTime() - b.at.getTime()),
    prayerDays,
    total: final.length,
  });
  return final.length;
}

/** The channel and sound for a prayer alert, for the test notification. */
export function prayerAlertSound(sound: AlertSound) {
  return { channelId: prayerChannel(sound), sound: soundFile(sound) };
}

const askedForNotifications = createPersistedState<boolean>(
  'notificationsAsked',
  false,
  (v): v is boolean => typeof v === 'boolean',
);

/**
 * Prayer alerts are on by default, so once a place is set the app asks (one time) for
 * permission to notify, then schedules them. Returns whether notifications are allowed.
 */
export async function askForNotificationsOnce(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (askedForNotifications.get() || !current.canAskAgain) return false;
  askedForNotifications.set(true);
  const ok = await ensureNotificationPermission();
  if (ok) {
    await rescheduleReminders();
    if (Platform.OS === 'android' && !canScheduleExactAlarms()) {
      Alert.alert(
        t('notify.exact.title'),
        t('notify.exact.body'),
        [
          { text: t('notify.exact.notNow'), style: 'cancel' },
          { text: t('notify.exact.allow'), onPress: openExactAlarmSettings },
        ],
      );
    }
  }
  return ok;
}
