/**
 * Nearby mosques: what the page asks for and what it gets back (app/nearby-actions.ts). Shared by
 * the server action and the page, so it holds no secrets and no server-only imports.
 */

/** The radii the page offers, in metres. */
export const NEARBY_RADII = [1000, 3000, 5000, 10000] as const;
export type Radius = (typeof NEARBY_RADII)[number];
export const DEFAULT_RADIUS: Radius = 3000;
/**
 * The most mosques asked for (the API's maximum for the website; its public endpoint stops at 50).
 * The map shows them all, clustered; the list shows them a page at a time.
 */
export const NEARBY_LIMIT = 300;
/** Rows the list shows at first, and adds with each Show more. */
export const LIST_PAGE = 25;

/** To 4 decimals, about 11 m: close enough to find the nearest mosque, too coarse to be a door. */
export const roundPoint = (lat: number, lng: number) => ({ lat: Math.round(lat * 1e4) / 1e4, lng: Math.round(lng * 1e4) / 1e4 });

export type NearbyPhoto = {
  url: string;
  width: number | null;
  height: number | null;
  author: string | null;
  licence: string | null;
  licenceUrl: string | null;
  /** The photo's own page (Wikimedia Commons), which the credit links to. */
  page: string | null;
};

export type NearbyMosque = {
  id: string;
  name: string;
  kind: 'mosque' | 'prayer_room';
  lat: number;
  lng: number;
  /** Metres from the point searched. */
  distance: number;
  address: string | null;
  photo: NearbyPhoto | null;
};

export type Credit = { text: string; licence: string; url: string | null };

export type NearbyResult =
  | { ok: true; mosques: NearbyMosque[]; attribution: Credit[]; radius: Radius; capped: boolean }
  | { ok: false; error: 'busy' | 'failed' | 'unavailable' };

/** Photos are only ever ours to show from here (the CSP allows no other photo host either). */
const PHOTO_HOST = 'https://photos.ratilquran.com/';

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return t ? t.slice(0, max) : null;
};
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** An https link, or null: these come from third-party data and end up in href. */
function link(v: unknown): string | null {
  const s = text(v, 2000);
  if (!s) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}

function photo(v: unknown): NearbyPhoto | null {
  if (!v || typeof v !== 'object') return null;
  const p = v as Record<string, unknown>;
  const url = link(p.url);
  if (!url || !url.startsWith(PHOTO_HOST)) return null;
  return {
    url,
    width: num(p.width),
    height: num(p.height),
    author: text(p.author, 200),
    licence: text(p.licence, 80),
    licenceUrl: link(p.licence_url),
    page: link(p.source_page),
  };
}

/**
 * The API's answer (GET /v1/mosques/nearby's body) cut down to what the page shows, every field
 * checked again: names and addresses as plain strings, links https only, photos from our own host.
 */
export function cleanAnswer(body: unknown, radius: Radius): NearbyResult {
  if (!body || typeof body !== 'object') return { ok: false, error: 'failed' };
  const b = body as { mosques?: unknown; attribution?: unknown };
  if (!Array.isArray(b.mosques)) return { ok: false, error: 'failed' };
  const mosques: NearbyMosque[] = [];
  for (const raw of b.mosques.slice(0, NEARBY_LIMIT)) {
    if (!raw || typeof raw !== 'object') continue;
    const m = raw as Record<string, unknown>;
    const location = (m.location ?? {}) as Record<string, unknown>;
    const id = text(m.id, 200);
    const name = text(m.name, 200);
    const lat = num(location.lat);
    const lng = num(location.lng);
    const distance = num(m.distance_m);
    if (!id || !/^[\w:./-]+$/.test(id) || !name || lat === null || lng === null || distance === null) continue;
    mosques.push({
      id,
      name,
      kind: m.kind === 'prayer_room' ? 'prayer_room' : 'mosque',
      lat,
      lng,
      distance,
      address: text(m.address, 300),
      photo: photo(m.photo),
    });
  }
  const attribution: Credit[] = [];
  if (Array.isArray(b.attribution))
    for (const a of b.attribution.slice(0, 5)) {
      const c = (a ?? {}) as Record<string, unknown>;
      const t = text(c.text, 120);
      if (t) attribution.push({ text: t, licence: text(c.licence, 60) ?? '', url: link(c.licence_url) });
    }
  return { ok: true, mosques, attribution, radius, capped: mosques.length >= NEARBY_LIMIT };
}

/** A place found by the place search (OpenStreetMap Nominatim), for the reader to pick from. */
export type Place = { name: string; label: string; lat: number; lng: number };
export type PlaceResult = { ok: true; places: Place[] } | { ok: false; error: 'busy' | 'failed' | 'unavailable' | 'short' };

/** The longest place query taken. */
export const PLACE_QUERY_MAX = 200;

/**
 * Nominatim's answer (format=jsonv2) cut down to what the page shows: a short name, the first few
 * parts of its full name (so "Al Sadd, Doha, Qatar" rather than every district and postcode), and
 * the point. Everything is checked again: these are third-party strings.
 */
export function cleanPlaces(body: unknown): Place[] {
  if (!Array.isArray(body)) return [];
  const places: Place[] = [];
  for (const raw of body.slice(0, 5)) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const lat = Number(r.lat);
    const lng = Number(r.lon);
    const full = text(r.display_name, 400);
    if (!full || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
    const parts = full.split(',').map((p) => p.trim()).filter(Boolean);
    const name = text(r.name, 120) || parts[0];
    const rest = parts.filter((p) => p !== name);
    const label = [...rest.slice(0, 2), ...(rest.length > 2 ? [rest[rest.length - 1]] : [])].join(', ');
    // A city and its boundary often come back as two matches that read the same: keep one.
    if (places.some((p) => p.name === name && p.label === label)) continue;
    places.push({ name, label, lat, lng });
  }
  return places;
}
