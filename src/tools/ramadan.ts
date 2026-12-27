import RAMADAN from '@/assets/data/ramadan.json';
import type { HadithRef, VerseRange } from '@/books/seerah';
import { t, type Key } from '@/i18n';
import { hijriMonthDays, toHijri } from '@/tools/hijri';
import type { Place } from '@/tools/location';
import { prayerTimesFor, type PrayerSettings } from '@/tools/prayer';
import { createPersistedState } from '@/utils/persisted-state';
import { seasonPreview, type SeasonPreview } from '@/utils/season';

/**
 * Ramadan: where we are in the month (before it, in it, or Eid and Shawwal after), the fast's
 * times each day, and what the reader keeps track of — fasts, Taraweeh, the last ten nights,
 * fasts to make up, and the six days of Shawwal. Dates follow the Hijri calendar with the
 * reader's moon-sighting adjustment (tools/hijri.ts).
 */

const DAY = 86_400_000;

export type RamadanStage =
  | { stage: 'before'; daysUntil: number }
  | { stage: 'during'; day: number }
  | { stage: 'eid' }
  | { stage: 'shawwal'; day: number }
  | { stage: 'after' };

export type RamadanCalendar = {
  /** The Hijri year of the Ramadan shown (this one, or the next). */
  year: number;
  /** One date (at noon) per day of the month, 29 or 30 of them. */
  days: Date[];
  stage: RamadanStage;
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const noon = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
const plusDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / DAY);

/** Development previews: a Ramadan placed around today, at the stage being previewed. */
/** Previews keep their marks under year 0, so testing never touches a real Ramadan's record. */
export const PREVIEW_YEAR = 0;

function previewCalendar(now: Date, preview: SeasonPreview): RamadanCalendar | null {
  const year = PREVIEW_YEAR;
  const month = (firstDay: Date): Date[] => Array.from({ length: 30 }, (_, i) => plusDays(firstDay, i));
  switch (preview) {
    case 'before-ramadan':
      return { year, days: month(plusDays(now, 12)), stage: { stage: 'before', daysUntil: 12 } };
    case 'ramadan':
      return { year, days: month(plusDays(now, -11)), stage: { stage: 'during', day: 12 } };
    case 'last-ten':
      return { year, days: month(plusDays(now, -24)), stage: { stage: 'during', day: 25 } };
    case 'eid':
      return { year, days: month(plusDays(now, -30)), stage: { stage: 'eid' } };
    default:
      return null;
  }
}

/** This year's Ramadan, or the coming one, and where today falls. */
export function ramadanCalendar(now = new Date(), preview: SeasonPreview = seasonPreview.get()): RamadanCalendar {
  const previewed = previewCalendar(now, preview);
  if (previewed) return previewed;
  const h = toHijri(now);
  // After Shawwal, show the next Ramadan.
  const year = h.month > 10 ? h.year + 1 : h.year;
  const days = hijriMonthDays(year, 9, now).map(noon);
  let stage: RamadanStage;
  if (h.year === year && h.month === 9) stage = { stage: 'during', day: h.day };
  else if (h.year === year && h.month === 10) stage = h.day === 1 ? { stage: 'eid' } : { stage: 'shawwal', day: h.day };
  else if (days.length && now < days[0]) stage = { stage: 'before', daysUntil: daysBetween(now, days[0]) };
  else stage = { stage: 'after' };
  return { year, days, stage };
}

export type FastDay = { day: number; date: Date; suhoor: Date; iftar: Date };

/** Suhoor ends at Fajr and Iftar is at Maghrib, by the reader's own prayer settings. */
export function timetable(cal: RamadanCalendar, where: Place, settings: PrayerSettings): FastDay[] {
  return cal.days.map((date, i) => {
    const t = prayerTimesFor(where, date, settings);
    return { day: i + 1, date, suhoor: t.fajr, iftar: t.maghrib };
  });
}

/** The next moment that matters while fasting: Iftar today, or when Suhoor ends next. */
export function nextFastMoment(where: Place, settings: PrayerSettings, now = new Date()) {
  const today = prayerTimesFor(where, now, settings);
  if (now < today.fajr) return { kind: 'suhoor' as const, at: today.fajr, from: prayerTimesFor(where, new Date(now.getTime() - DAY), settings).maghrib };
  if (now < today.maghrib) return { kind: 'iftar' as const, at: today.maghrib, from: today.fajr };
  return { kind: 'suhoor' as const, at: prayerTimesFor(where, new Date(now.getTime() + DAY), settings).fajr, from: today.maghrib };
}

export const isOddNight = (night: number) => night >= 21 && night % 2 === 1;

// ---- What the reader keeps ------------------------------------------------------------------

export type FastStatus = 'fasted' | 'missed' | 'excused';
const FAST_STATUSES: FastStatus[] = ['fasted', 'missed', 'excused'];

type ByYear<T> = Record<string, T>;
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Each day's fast, by Hijri year and day of Ramadan. */
export const fastLog = createPersistedState<ByYear<Record<string, FastStatus>>>('ramadan.fasts', {}, (v): v is ByYear<Record<string, FastStatus>> =>
  isRecord(v) && Object.values(v).every((y) => isRecord(y) && Object.values(y).every((s) => FAST_STATUSES.includes(s as FastStatus))),
);

/** Nights of Taraweeh prayed, by year. */
export const taraweehLog = createPersistedState<ByYear<number[]>>('ramadan.taraweeh', {}, (v): v is ByYear<number[]> =>
  isRecord(v) && Object.values(v).every(Array.isArray),
);

/** What was done on each of the last ten nights, by year and night. */
const deed = <const K extends string>(key: K) => ({
  key,
  /** In the app's language, read when shown. */
  get label() {
    return t(`ramadan.deed.${key}` as Key);
  },
});
export const NIGHT_DEEDS = [deed('qiyam'), deed('quran'), deed('dua'), deed('sadaqah')] as const;
export type NightDeed = (typeof NIGHT_DEEDS)[number]['key'];
export const nightLog = createPersistedState<ByYear<Record<string, NightDeed[]>>>('ramadan.nights', {}, (v): v is ByYear<Record<string, NightDeed[]>> =>
  isRecord(v) && Object.values(v).every((y) => isRecord(y) && Object.values(y).every(Array.isArray)),
);

/** Fasts made up since, by the year they were owed from. */
export const madeUp = createPersistedState<ByYear<number>>('ramadan.madeUp', {}, (v): v is ByYear<number> =>
  isRecord(v) && Object.values(v).every((n) => typeof n === 'number'),
);

/** Days of Shawwal fasted (as yyyy-mm-dd), by year. */
export const shawwalLog = createPersistedState<ByYear<string[]>>('ramadan.shawwal', {}, (v): v is ByYear<string[]> =>
  isRecord(v) && Object.values(v).every(Array.isArray),
);

const key = (n: number) => String(n);

/** Cycles a day's fast: unmarked → fasted → missed → excused → unmarked. */
export function cycleFast(year: number, day: number) {
  fastLog.set((log) => {
    const y = { ...(log[key(year)] ?? {}) };
    const now = y[key(day)];
    const next = now === undefined ? 'fasted' : FAST_STATUSES[FAST_STATUSES.indexOf(now) + 1];
    if (next) y[key(day)] = next;
    else delete y[key(day)];
    return { ...log, [key(year)]: y };
  });
}

export function setFast(year: number, day: number, status: FastStatus | null) {
  fastLog.set((log) => {
    const y = { ...(log[key(year)] ?? {}) };
    if (status) y[key(day)] = status;
    else delete y[key(day)];
    return { ...log, [key(year)]: y };
  });
}

export function toggleTaraweeh(year: number, night: number) {
  taraweehLog.set((log) => {
    const nights = log[key(year)] ?? [];
    return { ...log, [key(year)]: nights.includes(night) ? nights.filter((n) => n !== night) : [...nights, night].sort((a, b) => a - b) };
  });
}

export function toggleNightDeed(year: number, night: number, deed: NightDeed) {
  nightLog.set((log) => {
    const y = { ...(log[key(year)] ?? {}) };
    const done = y[key(night)] ?? [];
    y[key(night)] = done.includes(deed) ? done.filter((d) => d !== deed) : [...done, deed];
    return { ...log, [key(year)]: y };
  });
}

/** Fasts owed per year: the days missed or excused, less those made up. */
export function owedFasts(log: ByYear<Record<string, FastStatus>>, made: ByYear<number>) {
  return Object.entries(log)
    .map(([year, days]) => {
      const missed = Object.values(days).filter((s) => s !== 'fasted').length;
      return { year: Number(year), missed, madeUp: Math.min(made[year] ?? 0, missed), owed: Math.max(0, missed - (made[year] ?? 0)) };
    })
    .filter((y) => y.missed > 0 && y.year !== PREVIEW_YEAR)
    .sort((a, b) => b.year - a.year);
}

export function changeMadeUp(year: number, by: number) {
  madeUp.set((m) => ({ ...m, [key(year)]: Math.max(0, (m[key(year)] ?? 0) + by) }));
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Marks today as one of the six days of Shawwal (or unmarks it). */
export function toggleShawwalToday(year: number, today = new Date()) {
  shawwalLog.set((log) => {
    const days = log[key(year)] ?? [];
    const d = iso(today);
    return { ...log, [key(year)]: days.includes(d) ? days.filter((x) => x !== d) : [...days, d].slice(-6) };
  });
}
export const isShawwalToday = (days: string[], today = new Date()) => days.includes(iso(today));

// ---- The words: a hadith a day, the du'as, Seerah in 30 nights --------------------------------

type Hadith = HadithRef & { meaning: string };
export type RamadanDua = { id: string; title: string; when: string; translit: string; meaning: string; hadith: HadithRef; draft: boolean };
type RamadanData = {
  days: { title: string; hadith: Hadith; draft: boolean }[];
  duas: RamadanDua[];
  iftar: Hadith | null;
  verses: Record<'fasting' | 'near' | 'qadr', VerseRange>;
  seerahNights: string[];
};

const data = RAMADAN as unknown as RamadanData;
// Words waiting for scholarly review are shown in development builds only.
const visible = (x: { draft: boolean }) => __DEV__ || !x.draft;

/** The hadith for a day of Ramadan (1–30), if it's been reviewed. */
export function hadithOfDay(day: number) {
  const d = data.days[Math.min(Math.max(day, 1), data.days.length) - 1];
  return d && visible(d) ? d : null;
}
export const RAMADAN_DAYS = data.days.filter(visible);
export const RAMADAN_DUAS = data.duas.filter(visible);
export const ramadanDua = (id: string) => RAMADAN_DUAS.find((d) => d.id === id) ?? null;
/** The Sunnah of breaking the fast (dates, then water). */
export const IFTAR_SUNNAH = data.iftar;
export const RAMADAN_VERSES = data.verses;

/** The Seerah episode for a night of Ramadan; night 30 is His way ﷺ. */
export const seerahNight = (night: number): string | null => data.seerahNights[night - 1] ?? null;

/** One of the month's hadith by its reference (e.g. "bukhari:1503"), if it's been reviewed. */
export function ramadanHadith(ref: string) {
  const [collection, number] = ref.split(':');
  return RAMADAN_DAYS.find((d) => d.hadith.collection === collection && d.hadith.number === Number(number)) ?? null;
}

/**
 * Which night of Ramadan "tonight" is. A night comes before its day: during the 12th fast, the
 * coming night is the 13th; before Fajr, it's still the night of the current day.
 */
export function tonight(day: number, total: number, where: Place | null, settings: PrayerSettings, now = new Date()) {
  const beforeFajr = where ? now < prayerTimesFor(where, now, settings).fajr : now.getHours() < 4;
  return beforeFajr ? day : Math.min(day + 1, total);
}
