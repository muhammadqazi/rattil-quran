/**
 * Hijri dates. Uses the device's Umm al-Qura calendar when available, otherwise the
 * standard tabular (arithmetical) Islamic calendar, which can differ by a day.
 */
import { t, type Key } from '@/i18n';
import { toArabicDigits } from '@/utils/arabic-digits';
import { createPersistedState } from '@/utils/persisted-state';

export type HijriDate = { day: number; month: number; year: number };

const MONTHS_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];

/** Each month's name: `en` in the app's language (read when used), `ar` always the Arabic. */
export const HIJRI_MONTHS: readonly { readonly en: string; readonly ar: string }[] = MONTHS_AR.map((ar, i) => ({
  get en() {
    return t(`prayer.hijri.month.${i + 1}` as Key);
  },
  ar,
}));

let formatter: Intl.DateTimeFormat | null | undefined;

function umalqura(date: Date): HijriDate | null {
  if (formatter === undefined) {
    try {
      formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric',
      });
    } catch {
      formatter = null;
    }
  }
  if (!formatter) return null;
  try {
    const parts = formatter.formatToParts(date);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const h = { day: get('day'), month: get('month'), year: get('year') };
    // A runtime without the Islamic calendar silently returns Gregorian values.
    if (!(h.year > 1300 && h.year < 1600 && h.month >= 1 && h.month <= 12)) {
      formatter = null;
      return null;
    }
    return h;
  } catch {
    formatter = null;
    return null;
  }
}

function tabular(date: Date): HijriDate {
  let y = date.getFullYear();
  let m = date.getMonth() + 1;
  const d = date.getDate();
  if (m < 3) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l = l - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { day, month, year };
}

const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

/**
 * Days to move the calendar by to match local moon sighting: Umm al-Qura may begin a month a
 * day before (or after) the reader's country. −1 means "our months begin a day later".
 */
export const hijriAdjust = createPersistedState<number>(
  'hijri.adjust',
  0,
  (v): v is number => typeof v === 'number' && Number.isInteger(v) && Math.abs(v) <= 2,
);

export const toHijri = (date: Date): HijriDate => {
  const shift = hijriAdjust.get();
  const d = shift ? addDays(date, shift) : date;
  return umalqura(d) ?? tabular(d);
};

/** In the app's language, e.g. "16 Rabi' al-Thani 1448 AH". */
export const formatHijri = (h: HijriDate) => t('prayer.hijri.date', { day: h.day, month: HIJRI_MONTHS[h.month - 1].en, year: h.year });
/** The same without the era ("AH"), where space is short. */
export const formatHijriShort = (h: HijriDate) => t('prayer.hijri.dateShort', { day: h.day, month: HIJRI_MONTHS[h.month - 1].en, year: h.year });
/** Arabic form, isolated as right-to-left so it reads correctly beside English text. */
export const formatHijriAr = (h: HijriDate) =>
  `\u2067${toArabicDigits(h.day)} ${HIJRI_MONTHS[h.month - 1].ar} ${toArabicDigits(h.year)}هـ\u2069`;

/** The Gregorian dates of a Hijri month (found by stepping from a nearby day). */
export function hijriMonthDays(year: number, month: number, near: Date = new Date()): Date[] {
  // Walk to some day inside the target month, then back to its first day.
  let d = new Date(near.getFullYear(), near.getMonth(), near.getDate(), 12);
  for (let guard = 0; guard < 4000; guard++) {
    const h = toHijri(d);
    const diff = (year - h.year) * 12 + (month - h.month);
    if (diff === 0) break;
    d = addDays(d, diff > 0 ? Math.min(diff * 29, 300) || 1 : Math.max(diff * 29, -300) || -1);
  }
  while (toHijri(addDays(d, -1)).month === month) d = addDays(d, -1);
  const days: Date[] = [];
  while (toHijri(d).month === month && days.length < 31) {
    days.push(d);
    d = addDays(d, 1);
  }
  return days;
}

const event = (month: number, day: number, key: Key, ar: string) => ({
  month,
  day,
  /** In the app's language, read when shown. */
  get en() {
    return t(key);
  },
  ar,
});

/** Widely observed days of the Islamic year. */
export const ISLAMIC_EVENTS: { month: number; day: number; readonly en: string; ar: string }[] = [
  event(1, 1, 'prayer.event.newYear', 'رأس السنة الهجرية'),
  event(1, 10, 'prayer.event.ashura', 'يوم عاشوراء'),
  event(9, 1, 'prayer.event.ramadan', 'أول رمضان'),
  event(9, 21, 'prayer.event.lastTen', 'العشر الأواخر'),
  event(10, 1, 'prayer.event.fitr', 'عيد الفطر'),
  event(12, 1, 'prayer.event.dhulHijjah', 'عشر ذي الحجة'),
  event(12, 8, 'prayer.event.tarwiyah', 'يوم التروية'),
  event(12, 9, 'prayer.event.arafah', 'يوم عرفة'),
  event(12, 10, 'prayer.event.adha', 'عيد الأضحى'),
];
