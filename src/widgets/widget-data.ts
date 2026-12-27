import { t } from '@/i18n';
import type { Place } from '@/tools/location';
import { formatClock, formatClockShort, PRAYER_LABELS, prayerName, prayerTimesFor, SALAH, type PrayerSettings } from '@/tools/prayer';
import { toHijri } from '@/tools/hijri';
import { createPersistedState } from '@/utils/persisted-state';

import type { ListenProps } from './listen';
import type { NextPrayerProps } from './next-prayer';
import type { VerseOfDayProps } from './verse-of-day';

/**
 * What the Home Screen widgets show, kept free of the Quran database so Android can render
 * them from a background task without the app open.
 */

export const DAY = 86_400_000;
const clock = (d: Date) => formatClockShort(d);

/** Every prayer from today through the day after tomorrow, in order. */
export function upcoming(where: Place, settings: PrayerSettings, now: Date) {
  const out: { name: (typeof SALAH)[number]; time: Date; day: Date }[] = [];
  for (let d = 0; d < 3; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 12);
    const t = prayerTimesFor(where, day, settings);
    for (const p of SALAH) out.push({ name: p, time: t[p], day });
  }
  return out;
}

export function nextPrayerProps(where: Place, settings: PrayerSettings, at: Date): NextPrayerProps | null {
  const all = upcoming(where, settings, new Date(at.getTime() - DAY));
  const next = all.find((x) => x.time > at);
  if (!next) return null;
  const sameDay = all.filter((x) => x.day.toDateString() === next.day.toDateString());
  // In Ramadan, Maghrib is Iftar.
  const iftar = next.name === 'maghrib' && toHijri(next.time).month === 9;
  return {
    name: iftar ? t('prayer.widget.iftar') : prayerName(next.name),
    ar: PRAYER_LABELS[next.name].ar,
    time: formatClock(next.time),
    at: next.time.getTime(),
    place: where.name,
    times: sameDay.map((x) => ({ name: prayerName(x.name), time: clock(x.time), next: x.name === next.name, past: x.time <= at })),
    label: t('prayer.widget.nextPrayer'),
    until: t('prayer.widget.in'),
  };
}

/** Keyed by the local date (`Date.toDateString()`), matching the iOS widget's day boundaries. */
type DayVerse = { date: string; verse: VerseOfDayProps };

/** A week of verses, written by the app, for the Android widget to pick today's from. */
export const widgetVerses = createPersistedState<DayVerse[]>('widgetVerses', [], (v): v is DayVerse[] => Array.isArray(v));

/** The verse for today, if the app has stored one. */
export function todaysVerse(now = new Date()): VerseOfDayProps | null {
  const today = now.toDateString();
  return widgetVerses.get().find((v) => v.date === today)?.verse ?? null;
}

/** The last recitation listened to: what the Listen widget offers to play again. */
export type LastListened = { surah: number; reciterId: string; reciter: string; verse: string | null };

const isLastListened = (v: unknown): v is LastListened | null =>
  v === null ||
  (typeof v === 'object' &&
    typeof (v as LastListened).surah === 'number' &&
    typeof (v as LastListened).reciterId === 'string' &&
    typeof (v as LastListened).reciter === 'string');

export const lastListened = createPersistedState<LastListened | null>('lastListened', null, isLastListened);

/** The Listen widget's props as the app last wrote them (with the surah names from the database), for Android. */
export const widgetListen = createPersistedState<ListenProps | null>(
  'widgetListen',
  null,
  (v): v is ListenProps | null => v === null || (typeof v === 'object' && typeof (v as ListenProps).play === 'string'),
);

/** The `play` link (no scheme) the widgets and Siri open: a surah, optionally with a reciter and a verse to start from. */
export function playLink(surah: number, reciterId?: string, verse?: string | null) {
  const q = [`surah=${surah}`];
  if (reciterId) q.push(`reciter=${encodeURIComponent(reciterId)}`);
  if (verse) q.push(`verse=${encodeURIComponent(verse)}`);
  return `play?${q.join('&')}`;
}

/**
 * What the Listen widget shows for a recitation; `names` come from the Quran database. Without
 * either (Android, before the app's first launch) it offers Al-Fatiha with the reader's reciter.
 */
export function listenProps(last: LastListened | null, names: { name: string; ar: string } | null): ListenProps {
  const surah = last?.surah ?? 1;
  const id = last?.reciterId;
  return {
    surah,
    name: names?.name ?? t('common.surahN', { n: surah }),
    ar: names?.ar ?? '',
    reciter: last?.reciter ?? '',
    play: playLink(surah, id, last?.verse),
    prev: surah > 1 ? playLink(surah - 1, id) : '',
    next: surah < 114 ? playLink(surah + 1, id) : '',
    label: t('prayer.widget.listen'),
    resume: last?.verse ? t('prayer.widget.continueFrom', { verse: last.verse }) : '',
  };
}
