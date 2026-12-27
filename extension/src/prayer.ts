import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes } from 'adhan';

/** The same conventions as the app and the website (web/lib/prayer.ts): the method follows the country. */
export const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerName = (typeof PRAYERS)[number];
export const SALAH: PrayerName[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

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

/**
 * The country of a time zone, for the countries whose method differs from the default. A located
 * place has coordinates but no country, and looking one up would mean sending the location away.
 */
const ZONE_COUNTRY: Record<string, string> = {
  'Asia/Riyadh': 'SA', 'Asia/Aden': 'YE', 'Asia/Qatar': 'QA', 'Asia/Bahrain': 'BH', 'Asia/Dubai': 'AE', 'Asia/Muscat': 'OM',
  'Asia/Kuwait': 'KW', 'Africa/Cairo': 'EG', 'Africa/Khartoum': 'SD', 'Africa/Tripoli': 'LY', 'Asia/Damascus': 'SY',
  'Asia/Beirut': 'LB', 'Asia/Baghdad': 'IQ', 'Asia/Amman': 'JO', 'Asia/Gaza': 'PS', 'Asia/Hebron': 'PS',
  'Asia/Karachi': 'PK', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Dhaka': 'BD', 'Asia/Kabul': 'AF',
  'Asia/Kuala_Lumpur': 'MY', 'Asia/Kuching': 'MY', 'Asia/Singapore': 'SG', 'Asia/Jakarta': 'ID', 'Asia/Pontianak': 'ID',
  'Asia/Makassar': 'ID', 'Asia/Jayapura': 'ID', 'Asia/Brunei': 'BN', 'Europe/Istanbul': 'TR', 'Asia/Tehran': 'IR',
  'Europe/London': 'GB', 'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Phoenix': 'US',
  'America/Los_Angeles': 'US', 'America/Anchorage': 'US', 'Pacific/Honolulu': 'US', 'America/Detroit': 'US',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA',
  'America/Halifax': 'CA', 'America/Regina': 'CA', 'America/St_Johns': 'CA',
};
export const zoneCountry = () => ZONE_COUNTRY[Intl.DateTimeFormat().resolvedOptions().timeZone];

export type City = { name: string; lat: number; lng: number; country: string; tz: string };
const C = (name: string, lat: number, lng: number, country: string, tz: string): City => ({ name, lat, lng, country, tz });

/** The app's city list, with the time zone each city's times are shown in. */
export const CITIES: City[] = [
  C('Makkah', 21.4225, 39.8262, 'SA', 'Asia/Riyadh'),
  C('Madinah', 24.4672, 39.6111, 'SA', 'Asia/Riyadh'),
  C('Riyadh', 24.7136, 46.6753, 'SA', 'Asia/Riyadh'),
  C('Jeddah', 21.5433, 39.1728, 'SA', 'Asia/Riyadh'),
  C('Doha', 25.2854, 51.531, 'QA', 'Asia/Qatar'),
  C('Dubai', 25.2048, 55.2708, 'AE', 'Asia/Dubai'),
  C('Abu Dhabi', 24.4539, 54.3773, 'AE', 'Asia/Dubai'),
  C('Kuwait City', 29.3759, 47.9774, 'KW', 'Asia/Kuwait'),
  C('Manama', 26.2285, 50.586, 'BH', 'Asia/Bahrain'),
  C('Muscat', 23.588, 58.3829, 'OM', 'Asia/Muscat'),
  C('Amman', 31.9539, 35.9106, 'JO', 'Asia/Amman'),
  C('Jerusalem', 31.7683, 35.2137, 'PS', 'Asia/Jerusalem'),
  C('Cairo', 30.0444, 31.2357, 'EG', 'Africa/Cairo'),
  C('Istanbul', 41.0082, 28.9784, 'TR', 'Europe/Istanbul'),
  C('Tehran', 35.6892, 51.389, 'IR', 'Asia/Tehran'),
  C('Baghdad', 33.3152, 44.3661, 'IQ', 'Asia/Baghdad'),
  C('Karachi', 24.8607, 67.0011, 'PK', 'Asia/Karachi'),
  C('Lahore', 31.5204, 74.3587, 'PK', 'Asia/Karachi'),
  C('Islamabad', 33.6844, 73.0479, 'PK', 'Asia/Karachi'),
  C('Delhi', 28.6139, 77.209, 'IN', 'Asia/Kolkata'),
  C('Dhaka', 23.8103, 90.4125, 'BD', 'Asia/Dhaka'),
  C('Kuala Lumpur', 3.139, 101.6869, 'MY', 'Asia/Kuala_Lumpur'),
  C('Jakarta', -6.2088, 106.8456, 'ID', 'Asia/Jakarta'),
  C('Singapore', 1.3521, 103.8198, 'SG', 'Asia/Singapore'),
  C('Casablanca', 33.5731, -7.5898, 'MA', 'Africa/Casablanca'),
  C('Algiers', 36.7538, 3.0588, 'DZ', 'Africa/Algiers'),
  C('Tunis', 36.8065, 10.1815, 'TN', 'Africa/Tunis'),
  C('Lagos', 6.5244, 3.3792, 'NG', 'Africa/Lagos'),
  C('Nairobi', -1.2921, 36.8219, 'KE', 'Africa/Nairobi'),
  C('London', 51.5074, -0.1278, 'GB', 'Europe/London'),
  C('Paris', 48.8566, 2.3522, 'FR', 'Europe/Paris'),
  C('Berlin', 52.52, 13.405, 'DE', 'Europe/Berlin'),
  C('New York', 40.7128, -74.006, 'US', 'America/New_York'),
  C('Toronto', 43.6532, -79.3832, 'CA', 'America/Toronto'),
  C('Sydney', -33.8688, 151.2093, 'AU', 'Australia/Sydney'),
];

/** A located place has no name; `tz` is where its times are shown (the computer's own zone for a located place). */
export type Place = { name: string | null; lat: number; lng: number; country?: string; tz?: string };
export type Calc = { method: Method | 'auto'; hanafi: boolean };
export type DayTimes = Record<PrayerName, Date>;
type Day = { y: number; m: number; d: number };

/** The calendar date at a moment in a time zone. */
export function dateIn(tz: string | undefined, at: Date): Day {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get('year'), m: get('month'), d: get('day') };
}

/** A place's prayer times for a calendar day there. adhan reads the date's Y/M/D, so build it from parts. */
export function timesOn(place: Place, calc: Calc, day: Day): DayTimes {
  const coords = new Coordinates(place.lat, place.lng);
  const params = CalculationMethod[calc.method === 'auto' ? methodFor(place.country) : calc.method]();
  params.madhab = calc.hanafi ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coords);
  const t = new PrayerTimes(coords, new Date(day.y, day.m - 1, day.d, 12), params);
  return { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha };
}

/** Today's times at a place, by its own calendar. */
export const timesToday = (place: Place, calc: Calc, now = new Date()) => timesOn(place, calc, dateIn(place.tz, now));

/** The next of the five prayers after `now`; once Isha has begun, tomorrow's Fajr. */
export function nextPrayer(place: Place, calc: Calc, now = new Date()): { name: PrayerName; at: Date; tomorrow: boolean } {
  const today = timesToday(place, calc, now);
  const name = SALAH.find((p) => today[p] > now);
  if (name) return { name, at: today[name], tomorrow: false };
  const t = dateIn(place.tz, now);
  const next = new Date(Date.UTC(t.y, t.m - 1, t.d + 1));
  return { name: 'fajr', at: timesOn(place, calc, { y: next.getUTCFullYear(), m: next.getUTCMonth() + 1, d: next.getUTCDate() }).fajr, tomorrow: true };
}
