/** Hijri dates by the Umm al-Qura calendar, through the browser/Node Intl API. */
export const HIJRI_MONTHS = [
  'Muharram', 'Safar', "Rabi' al-Awwal", "Rabi' al-Thani", 'Jumada al-Ula', 'Jumada al-Akhirah',
  'Rajab', "Sha'ban", 'Ramadan', 'Shawwal', "Dhu al-Qa'dah", 'Dhu al-Hijjah',
];

const fmt = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', day: 'numeric', month: 'numeric', year: 'numeric' });

/** Hijri day/month/year for a Gregorian calendar date (given at noon UTC). */
export function hijriOf(date: Date) {
  const parts = fmt.formatToParts(date);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value.replace(/\D/g, ''));
  return { d: n('day'), m: n('month'), y: n('year') };
}

export const utcDay = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d, 12));
export const addDays = (date: Date, n: number) => new Date(date.getTime() + n * 86_400_000);

/** The dates the Hijri page counts down to; names are in each dictionary (tools.hijri.events). */
export const KEY_DATES = [
  { key: 'newYear', m: 1, d: 1 },
  { key: 'ashura', m: 1, d: 10 },
  { key: 'ramadan', m: 9, d: 1 },
  { key: 'fitr', m: 10, d: 1 },
  { key: 'arafah', m: 12, d: 9 },
  { key: 'adha', m: 12, d: 10 },
] as const;
