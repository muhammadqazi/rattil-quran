/** Checks for what staff type into the admin panel. Each returns the clean value, or null if it won't do. */

/** Trimmed, inner whitespace collapsed, control characters removed; null if empty or longer than `max`. */
export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return text && text.length <= max ? text : null;
}

/** Like cleanText, but an empty value is allowed (as ''). */
export function optionalText(value: unknown, max: number): string | null {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return '';
  return cleanText(value, max);
}

export const KINDS = ['mosque', 'prayer_room'] as const;
export type Kind = (typeof KINDS)[number];
/** For the Kind menus. */
export const KIND_OPTIONS: { value: string; label: string }[] = [
  { value: 'mosque', label: 'Mosque' },
  { value: 'prayer_room', label: 'Prayer room' },
];
export const cleanKind = (v: unknown): Kind | null => (KINDS as readonly unknown[]).includes(v) ? (v as Kind) : null;

function number(v: unknown, lo: number, hi: number): number | null {
  if (typeof v !== 'string' || !/^\s*[+-]?(\d+(\.\d*)?|\.\d+)\s*$/.test(v)) return null;
  const n = Number(v);
  return n >= lo && n <= hi ? Math.round(n * 1e6) / 1e6 : null;
}
export const cleanLat = (v: unknown) => number(v, -90, 90);
export const cleanLng = (v: unknown) => number(v, -180, 180);

/** ISO 3166-1 alpha-2, upper case; '' for none. */
export function cleanCountry(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return '';
  return typeof v === 'string' && /^[A-Za-z]{2}$/.test(v.trim()) ? v.trim().toUpperCase() : null;
}

export function cleanEmail(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const email = v.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/** A mosque id as the API knows them. */
export const PLACE_ID = /^(osm:(node|way|relation)\/\d+|overture:[0-9a-f-]{36}|wikidata:Q\d+|qa-awqaf:\d+|community:[0-9a-f-]{36})$/;
export const cleanPlaceId = (v: unknown): string | null => (typeof v === 'string' && PLACE_ID.test(v) ? v : null);

/** Row ids made by crypto.randomUUID() (form rows) or by the panel ('chg_…', 'inv_…'). */
export const cleanId = (v: unknown): string | null =>
  typeof v === 'string' && /^([0-9a-f-]{36}|(chg|inv|key)_[0-9a-f]{16,32})$/.test(v) ? v : null;

export type MosqueEdit = { name: string; address: string; kind: Kind; lat: number; lng: number; country: string };

/** The fields of the edit form, or what is wrong with them. */
export function mosqueEdit(form: FormData): { ok: true; value: MosqueEdit } | { ok: false; error: string } {
  const name = cleanText(form.get('name'), 120);
  const address = optionalText(form.get('address'), 200);
  const kind = cleanKind(form.get('kind'));
  const lat = cleanLat(form.get('lat'));
  const lng = cleanLng(form.get('lng'));
  const country = cleanCountry(form.get('country'));
  if (!name) return { ok: false, error: 'Give the name (up to 120 characters).' };
  if (address === null) return { ok: false, error: 'The address is too long (up to 200 characters).' };
  if (!kind) return { ok: false, error: 'Choose mosque or prayer room.' };
  if (lat === null || lng === null) return { ok: false, error: 'Latitude and longitude must be numbers on the map.' };
  if (country === null) return { ok: false, error: 'Country is a two-letter code, like PK or GB.' };
  return { ok: true, value: { name, address, kind, lat, lng, country } };
}
