import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla } from 'adhan';

/** Same conventions as the app (src/tools/prayer.ts): the method follows the country. */
export const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerName = (typeof PRAYERS)[number];
export const SALAH: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const LABELS: Record<PrayerName, { en: string; ar: string }> = {
  fajr: { en: 'Fajr', ar: 'الفجر' },
  sunrise: { en: 'Sunrise', ar: 'الشروق' },
  dhuhr: { en: 'Dhuhr', ar: 'الظهر' },
  asr: { en: 'Asr', ar: 'العصر' },
  maghrib: { en: 'Maghrib', ar: 'المغرب' },
  isha: { en: 'Isha', ar: 'العشاء' },
};

export const METHOD_NAMES = {
  MuslimWorldLeague: 'Muslim World League',
  UmmAlQura: 'Umm al-Qura, Makkah',
  Egyptian: 'Egyptian General Authority of Survey',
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
export type Method = keyof typeof METHOD_NAMES;

const COUNTRY_METHOD: Record<string, Method> = {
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
export const methodFor = (country?: string | null): Method => (country && COUNTRY_METHOD[country]) || 'MuslimWorldLeague';

export type City = { slug: string; name: string; country: string; countryName: string; lat: number; lng: number; tz: string };

const C = (name: string, lat: number, lng: number, country: string, countryName: string, tz: string): City => ({
  slug: name.toLowerCase().replace(/[^a-z]+/g, '-'),
  name,
  lat,
  lng,
  country,
  countryName,
  tz,
});

/** The app's city list, with the time zone each city's prayer times are shown in. */
export const CITIES: City[] = [
  C('Makkah', 21.4225, 39.8262, 'SA', 'Saudi Arabia', 'Asia/Riyadh'),
  C('Madinah', 24.4672, 39.6111, 'SA', 'Saudi Arabia', 'Asia/Riyadh'),
  C('Riyadh', 24.7136, 46.6753, 'SA', 'Saudi Arabia', 'Asia/Riyadh'),
  C('Jeddah', 21.5433, 39.1728, 'SA', 'Saudi Arabia', 'Asia/Riyadh'),
  C('Doha', 25.2854, 51.531, 'QA', 'Qatar', 'Asia/Qatar'),
  C('Dubai', 25.2048, 55.2708, 'AE', 'United Arab Emirates', 'Asia/Dubai'),
  C('Abu Dhabi', 24.4539, 54.3773, 'AE', 'United Arab Emirates', 'Asia/Dubai'),
  C('Kuwait City', 29.3759, 47.9774, 'KW', 'Kuwait', 'Asia/Kuwait'),
  C('Manama', 26.2285, 50.586, 'BH', 'Bahrain', 'Asia/Bahrain'),
  C('Muscat', 23.588, 58.3829, 'OM', 'Oman', 'Asia/Muscat'),
  C('Amman', 31.9539, 35.9106, 'JO', 'Jordan', 'Asia/Amman'),
  C('Jerusalem', 31.7683, 35.2137, 'PS', 'Palestine', 'Asia/Jerusalem'),
  C('Cairo', 30.0444, 31.2357, 'EG', 'Egypt', 'Africa/Cairo'),
  C('Istanbul', 41.0082, 28.9784, 'TR', 'Türkiye', 'Europe/Istanbul'),
  C('Tehran', 35.6892, 51.389, 'IR', 'Iran', 'Asia/Tehran'),
  C('Baghdad', 33.3152, 44.3661, 'IQ', 'Iraq', 'Asia/Baghdad'),
  C('Karachi', 24.8607, 67.0011, 'PK', 'Pakistan', 'Asia/Karachi'),
  C('Lahore', 31.5204, 74.3587, 'PK', 'Pakistan', 'Asia/Karachi'),
  C('Islamabad', 33.6844, 73.0479, 'PK', 'Pakistan', 'Asia/Karachi'),
  C('Delhi', 28.6139, 77.209, 'IN', 'India', 'Asia/Kolkata'),
  C('Dhaka', 23.8103, 90.4125, 'BD', 'Bangladesh', 'Asia/Dhaka'),
  C('Kuala Lumpur', 3.139, 101.6869, 'MY', 'Malaysia', 'Asia/Kuala_Lumpur'),
  C('Jakarta', -6.2088, 106.8456, 'ID', 'Indonesia', 'Asia/Jakarta'),
  C('Singapore', 1.3521, 103.8198, 'SG', 'Singapore', 'Asia/Singapore'),
  C('Casablanca', 33.5731, -7.5898, 'MA', 'Morocco', 'Africa/Casablanca'),
  C('Algiers', 36.7538, 3.0588, 'DZ', 'Algeria', 'Africa/Algiers'),
  C('Tunis', 36.8065, 10.1815, 'TN', 'Tunisia', 'Africa/Tunis'),
  C('Lagos', 6.5244, 3.3792, 'NG', 'Nigeria', 'Africa/Lagos'),
  C('Nairobi', -1.2921, 36.8219, 'KE', 'Kenya', 'Africa/Nairobi'),
  C('London', 51.5074, -0.1278, 'GB', 'United Kingdom', 'Europe/London'),
  C('Paris', 48.8566, 2.3522, 'FR', 'France', 'Europe/Paris'),
  C('Berlin', 52.52, 13.405, 'DE', 'Germany', 'Europe/Berlin'),
  C('New York', 40.7128, -74.006, 'US', 'United States', 'America/New_York'),
  C('Toronto', 43.6532, -79.3832, 'CA', 'Canada', 'America/Toronto'),
  C('Sydney', -33.8688, 151.2093, 'AU', 'Australia', 'Australia/Sydney'),
];
export const findCity = (slug: string) => CITIES.find((c) => c.slug === slug);

export type Options = { method?: Method; hanafi?: boolean };
export type DayTimes = Record<PrayerName, Date>;

/**
 * Times for the calendar day `y-m-d` at a place. adhan reads the date's local Y/M/D, so build it
 * from parts rather than from a Date in the server's own time zone.
 */
export function timesOn(lat: number, lng: number, y: number, m: number, d: number, opts: Options & { country?: string }): DayTimes {
  const coords = new Coordinates(lat, lng);
  const params = CalculationMethod[opts.method ?? methodFor(opts.country)]();
  params.madhab = opts.hanafi ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coords);
  const t = new PrayerTimes(coords, new Date(y, m - 1, d, 12), params);
  return { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha };
}

/** Today's calendar date in a time zone, as numbers. */
export function todayIn(tz: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get('year'), m: get('month'), d: get('day') };
}

export const clockIn = (date: Date, tz?: string) =>
  date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', ...(tz ? { timeZone: tz } : {}) });

export const qibla = (lat: number, lng: number) => Qibla(new Coordinates(lat, lng));

export function kmToKaaba(lat: number, lng: number) {
  const R = 6371;
  const r = (x: number) => (x * Math.PI) / 180;
  const [a1, o1, a2, o2] = [lat, lng, 21.4225, 39.8262].map(r);
  const h = Math.sin((a2 - a1) / 2) ** 2 + Math.cos(a1) * Math.cos(a2) * Math.sin((o2 - o1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const compassWord = (deg: number) => COMPASS[Math.round(deg / 45) % 8];

export function countdown(ms: number) {
  const total = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h} h ${m} min` : `${m} min`;
}
