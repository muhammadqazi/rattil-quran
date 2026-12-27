import type { SQLiteDatabase } from 'expo-sqlite';
import { AppState, Platform } from 'react-native';

import { playerState } from '@/audio/player';
import { DEFAULT_RECITER, findReciter, preferredReciterId } from '@/audio/reciters';
import { getSurahs, PICKTHALL } from '@/data/quran-db';
import { getTranslations, translationById, translationState } from '@/data/translations';
import { t } from '@/i18n';
import type { Place } from '@/tools/location';
import type { PrayerSettings } from '@/tools/prayer';
import { createPersistedState } from '@/utils/persisted-state';
import { translationId } from '@/utils/reader-prefs';

import type { NextPrayerProps } from './next-prayer';
import type { PrayerActivityProps } from './prayer-activity';
import type { VerseOfDayProps } from './verse-of-day';
import { DAY, lastListened, listenProps, nextPrayerProps, upcoming, widgetListen, widgetVerses, type LastListened } from './widget-data';

/** Whether to keep a countdown to the next prayer on the Lock Screen (a Live Activity). */
export const prayerCountdown = createPersistedState<boolean>(
  'prayerCountdown',
  false,
  (v): v is boolean => typeof v === 'boolean',
);

const ios = Platform.OS === 'ios';
const android = Platform.OS === 'android';

/** Redraws every Android widget of this kind from what's current. */
function redrawAndroid(widgetName: 'NextPrayer' | 'VerseOfDay' | 'Listen') {
  // Loaded lazily so iOS never bundles the Android widget code into its path.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { requestWidgetUpdate } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  const { renderWidget } = require('./android') as typeof import('./android');
  /* eslint-enable @typescript-eslint/no-require-imports */
  requestWidgetUpdate({ widgetName, renderWidget }).catch((err) => {
    if (__DEV__) console.warn(`${widgetName} widget update failed`, err);
  });
}

/**
 * Gives the Next prayer widget a timeline for the coming two days: one entry per prayer, each
 * switching to the one after. The countdown itself ticks without the app.
 */
export function updatePrayerWidget(where: Place | null, settings: PrayerSettings) {
  if (android) return redrawAndroid('NextPrayer');
  if (!ios || !where) return;
  try {
    // Loaded lazily so Android, which has no widget module, never touches it.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const widget = require('./next-prayer').default;
    const now = new Date();
    const switches = [now, ...upcoming(where, settings, now).map((x) => x.time).filter((t) => t > now)];
    const entries = switches
      .map((date) => ({ date, props: nextPrayerProps(where, settings, date) }))
      .filter((e): e is { date: Date; props: NextPrayerProps } => e.props !== null);
    widget.updateTimeline(entries);
  } catch (err) {
    if (__DEV__) console.warn('Prayer widget update failed', err);
  }
}

/** The verse for a given day (the same pick on every device), in the chosen translation. */
function verseFor(db: SQLiteDatabase, day: number): VerseOfDayProps | null {
  const v = db.getFirstSync<{ key: string; surah: number; page: number; text: string }>(
    'SELECT key, surah, page, text FROM verses ORDER BY surah, ayah LIMIT 1 OFFSET ?',
    (day * 7919) % 6236,
  );
  if (!v) return null;
  const chosen = translationId.get();
  const id = translationState.get().ready.has(chosen) && !translationById(chosen).rtl ? chosen : PICKTHALL;
  const text = getTranslations(db, [v.key], id)[0]?.t ?? '';
  const surah = getSurahs(db)[v.surah - 1];
  return { ar: v.text, text, ref: `${surah?.name ?? ''} ${v.key}`, page: v.page, label: t('prayer.widget.verseOfDay') };
}

/** A week of verses for the Verse of the day widget, one per day from local midnight. */
export function updateVerseWidget(db: SQLiteDatabase) {
  if (android) {
    const now = new Date();
    const week = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      const verse = verseFor(db, Math.floor((d === 0 ? now : date).getTime() / DAY));
      if (verse) week.push({ date: date.toDateString(), verse });
    }
    widgetVerses.set(week);
    return redrawAndroid('VerseOfDay');
  }
  if (!ios) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const widget = require('./verse-of-day').default;
    const now = new Date();
    const entries = [];
    for (let d = 0; d < 7; d++) {
      const date = d === 0 ? now : new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      const props = verseFor(db, Math.floor(date.getTime() / DAY));
      if (props) entries.push({ date, props });
    }
    widget.updateTimeline(entries);
  } catch (err) {
    if (__DEV__) console.warn('Verse widget update failed', err);
  }
}

/**
 * Shows the last recitation on the Listen widget (Al-Fatiha with the reader's reciter before any),
 * with the surah's names from the database.
 */
export function updateListenWidget(db: SQLiteDatabase) {
  if (!ios && !android) return;
  const reciter = findReciter(preferredReciterId.get()) ?? DEFAULT_RECITER;
  const last: LastListened = lastListened.get() ?? { surah: 1, reciterId: reciter.id, reciter: reciter.name, verse: null };
  const surah = getSurahs(db)[last.surah - 1];
  const props = listenProps(last, surah ? { name: surah.name, ar: surah.nameArabic } : null);
  widgetListen.set(props);
  if (android) return redrawAndroid('Listen');
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const widget = require('./listen').default;
    widget.updateSnapshot(props);
  } catch (err) {
    if (__DEV__) console.warn('Listen widget update failed', err);
  }
}

/**
 * Remembers what's playing (surah, reciter and verse) for the Listen widget. The widget is only
 * redrawn when the surah or reciter changes, on a pause or stop, and when the app goes to the
 * background, so the verse-by-verse progress doesn't use up the system's refresh budget.
 */
export function trackListening(db: SQLiteDatabase) {
  let shown = JSON.stringify(lastListened.get());
  const push = () => {
    const now = JSON.stringify(lastListened.get());
    if (now === shown) return;
    shown = now;
    updateListenWidget(db);
  };
  const unsubPlayer = playerState.subscribe(() => {
    const s = playerState.get();
    if (!s.surah || !s.reciter) return push();
    const prev = lastListened.get();
    const verse = s.verseKey?.startsWith(`${s.surah}:`) ? s.verseKey : null;
    const newTrack = prev?.surah !== s.surah || prev?.reciterId !== s.reciter.id;
    if (newTrack || prev?.verse !== verse || prev?.reciter !== s.reciter.name) {
      lastListened.set({ surah: s.surah, reciterId: s.reciter.id, reciter: s.reciter.name, verse });
    }
    if (newTrack || (s.status !== 'playing' && s.status !== 'loading')) push();
  });
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'background') push();
  });
  return () => {
    unsubPlayer();
    appState.remove();
  };
}

/**
 * Keeps one Lock Screen countdown to the next prayer while the setting is on. The app can only
 * start it while it's open, so it's refreshed whenever the app comes to the foreground.
 */
export async function syncPrayerActivity(where: Place | null, settings: PrayerSettings, retry = true) {
  if (!ios) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const factory = require('./prayer-activity').default;
    for (const a of factory.getInstances()) await a.end('immediate').catch(() => {});
    if (!prayerCountdown.get() || !where) return;
    const now = new Date();
    const next = nextPrayerProps(where, settings, now);
    if (!next) return;
    const props: PrayerActivityProps = {
      name: next.name,
      ar: next.ar,
      time: next.time,
      at: next.at,
      from: now.getTime(),
      place: next.place,
      label: t('prayer.widget.nextPrayerAt', { place: next.place }),
      atTime: t('prayer.widget.at', { time: next.time }),
    };
    factory.start(props, 'app.rattil.quran://prayer', new Date(next.at));
  } catch (err) {
    // iOS only starts one while the app is in front; at launch that can be a moment away.
    if (retry && String(err).includes('not foreground')) {
      setTimeout(() => syncPrayerActivity(where, settings, false), 1500);
      return;
    }
    if (__DEV__) console.warn('Prayer countdown failed', err);
  }
}
