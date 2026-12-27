import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla } from 'adhan';

import { LANGUAGE_INFO, appLanguage, t } from '@/i18n';
import type { Place } from '@/tools/location';
import { createPersistedState } from '@/utils/persisted-state';

export const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerName = (typeof PRAYERS)[number];
/** The five daily prayers (sunrise is a time, not a prayer). */
export const SALAH: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

const ARABIC_NAMES: Record<PrayerName, string> = {
  fajr: 'الفجر',
  sunrise: 'الشروق',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

/**
 * Each prayer's name: `en` in the app's language (read when used, so it follows a language
 * change), `ar` always the Arabic.
 */
export const PRAYER_LABELS = Object.fromEntries(
  PRAYERS.map((p) => [
    p,
    {
      get en() {
        return t(`prayer.name.${p}`);
      },
      ar: ARABIC_NAMES[p],
    },
  ]),
) as Record<PrayerName, { readonly en: string; ar: string }>;

/** A prayer's name in the app's language. */
export const prayerName = (p: PrayerName) => t(`prayer.name.${p}`);

export const METHODS = {
  auto: 'Automatic (by country)',
  MuslimWorldLeague: 'Muslim World League',
  UmmAlQura: 'Umm al-Qura, Makkah',
  Egyptian: 'Egyptian General Authority',
  Karachi: 'University of Islamic Sciences, Karachi',
  Dubai: 'Dubai',
  Qatar: 'Qatar',
  Kuwait: 'Kuwait',
  Singapore: 'Singapore, Malaysia, Indonesia',
  Turkey: 'Diyanet, Turkey',
  Tehran: 'Institute of Geophysics, Tehran',
  NorthAmerica: 'ISNA, North America',
  MoonsightingCommittee: 'Moonsighting Committee',
} as const;
export type MethodKey = keyof typeof METHODS;

/** A calculation method's name in the app's language (proper names stay as they are). */
export const methodName = (m: MethodKey) => (m === 'auto' ? t('prayer.method.auto') : METHODS[m]);
type ConcreteMethod = Exclude<MethodKey, 'auto'>;

const COUNTRY_METHOD: Record<string, ConcreteMethod> = {
  SA: 'UmmAlQura', YE: 'UmmAlQura',
  QA: 'Qatar', BH: 'Qatar',
  AE: 'Dubai', OM: 'Dubai',
  KW: 'Kuwait',
  EG: 'Egyptian', SD: 'Egyptian', LY: 'Egyptian', SY: 'Egyptian', LB: 'Egyptian', IQ: 'Egyptian', JO: 'Egyptian', PS: 'Egyptian',
  PK: 'Karachi', IN: 'Karachi', BD: 'Karachi', AF: 'Karachi',
  MY: 'Singapore', SG: 'Singapore', ID: 'Singapore', BN: 'Singapore',
  TR: 'Turkey',
  IR: 'Tehran',
  US: 'NorthAmerica', CA: 'NorthAmerica',
  GB: 'MoonsightingCommittee',
};

export type PrayerSettings = {
  method: MethodKey;
  /** Hanafi puts Asr later (shadow twice an object's length). */
  hanafiAsr: boolean;
  /** Minutes added to each time, for local mosque timetables. */
  adjust: Record<PrayerName, number>;
};

const DEFAULT_SETTINGS: PrayerSettings = {
  method: 'auto',
  hanafiAsr: false,
  adjust: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
};

export const prayerSettings = createPersistedState<PrayerSettings>(
  'prayerSettings',
  DEFAULT_SETTINGS,
  (v): v is PrayerSettings =>
    typeof v === 'object' && v !== null && (v as PrayerSettings).method in METHODS && typeof (v as PrayerSettings).adjust === 'object',
);

export function resolvedMethod(settings: PrayerSettings, p: Place): ConcreteMethod {
  if (settings.method !== 'auto') return settings.method;
  return (p.country && COUNTRY_METHOD[p.country]) || 'MuslimWorldLeague';
}

export type DayTimes = Record<PrayerName, Date>;

export function prayerTimesFor(p: Place, date: Date, settings: PrayerSettings): DayTimes {
  const coords = new Coordinates(p.latitude, p.longitude);
  const params = CalculationMethod[resolvedMethod(settings, p)]();
  params.madhab = settings.hanafiAsr ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coords);
  params.adjustments = { ...settings.adjust };
  const t = new PrayerTimes(coords, date, params);
  return { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha };
}

/** The next of the five prayers after `now` (tomorrow's Fajr after Isha). */
export function nextPrayer(p: Place, now: Date, settings: PrayerSettings): { name: PrayerName; time: Date } {
  const today = prayerTimesFor(p, now, settings);
  for (const name of SALAH) if (today[name] > now) return { name, time: today[name] };
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return { name: 'fajr', time: prayerTimesFor(p, tomorrow, settings).fajr };
}

/** Degrees clockwise from true north towards the Kaaba. */
export const qiblaBearing = (p: Place) => Qibla(new Coordinates(p.latitude, p.longitude));

/** Great-circle distance to the Kaaba in kilometres. */
export function distanceToKaaba(p: Place) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const [lat1, lon1, lat2, lon2] = [p.latitude, p.longitude, 21.4225, 39.8262].map(toRad);
  const a = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** A time of day in the app's language (its digits and its am/pm words). */
export const formatClock = (d: Date) => d.toLocaleTimeString(LANGUAGE_INFO[appLanguage.get()].tag, { hour: 'numeric', minute: '2-digit' });

/** A time without its am/pm word (in any language), for tight spaces such as widgets. */
export const formatClockShort = (d: Date) =>
  new Intl.DateTimeFormat(LANGUAGE_INFO[appLanguage.get()].tag, { hour: 'numeric', minute: '2-digit' })
    .formatToParts(d)
    .filter((part) => part.type !== 'dayPeriod')
    .map((part) => part.value)
    .join('')
    .trim();

export function formatCountdown(ms: number) {
  const total = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? t('prayer.countdown.hm', { h, m }) : t('prayer.countdown.m', { m });
}
