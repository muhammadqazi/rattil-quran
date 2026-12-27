// Mosques from rattil-mosques (read only): nearby a point, and one by id.
import { cover, haversine, prefixRange } from './geohash';

/** A mosque row as read (and cached) for a map square, with its first photo. */
export type Row = {
  place_id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  kind: string;
  country: string | null;
  source: Source;
  photo_url: string | null;
  photo_width: number | null;
  photo_height: number | null;
  photo_author: string | null;
  photo_licence: string | null;
  photo_licence_url: string | null;
  photo_page: string | null;
};

export type Source = 'osm' | 'overture' | 'wikidata' | 'qa-awqaf' | 'community';

/** The credit each source asks for; only these sources are served (never 'google', whose terms forbid it). */
export const ATTRIBUTION: Record<Source, { source: Source; text: string; licence: string; licence_url: string }> = {
  osm: { source: 'osm', text: '© OpenStreetMap contributors', licence: 'ODbL 1.0', licence_url: 'https://opendatacommons.org/licenses/odbl/1-0/' },
  overture: { source: 'overture', text: '© Overture Maps Foundation', licence: 'CDLA-Permissive-2.0', licence_url: 'https://cdla.dev/permissive-2-0/' },
  wikidata: { source: 'wikidata', text: 'Wikidata', licence: 'CC0 1.0', licence_url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  // Qatar's official mosque list (March 2024). It states no licence: credit the Ministry.
  'qa-awqaf': { source: 'qa-awqaf', text: 'Ministry of Endowments and Islamic Affairs, Qatar', licence: 'No licence stated; credit the Ministry', licence_url: 'https://www.awqaf.gov.qa' },
  // Sent in on ratilquran.com/mosques/add and checked by our staff; senders agree to CC BY-SA 4.0.
  community: { source: 'community', text: 'Rattil Quran community', licence: 'CC BY-SA 4.0', licence_url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
};
const SOURCES = Object.keys(ATTRIBUTION) as Source[];

export const PHOTOS_NOTE =
  'Show each photo with its credit: the author, the licence (linked to licence_url) and a link to source_page.';

// The photo in first place, if it is ours to pass on (Google's photos never are).
const SELECT = `SELECT m.place_id, m.name, m.address, m.lat, m.lng, m.kind, m.country, m.source,
  p.url AS photo_url, p.width AS photo_width, p.height AS photo_height, p.author_name AS photo_author,
  p.licence AS photo_licence, p.licence_url AS photo_licence_url, p.page_url AS photo_page
FROM mosques m
LEFT JOIN mosque_photos p ON p.place_id = m.place_id AND p.position = 1 AND p.url IS NOT NULL AND p.source IS NOT 'google'`;
// '+' keeps SQLite on the cell index; without it, it picks the index on source, which matches almost every row.
// Mosques hidden in the admin panel stay in the table but are never served.
const SERVED = `+m.source IN (${SOURCES.map((s) => `'${s}'`).join(', ')})
  AND m.hidden_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM mosque_blocklist b WHERE b.place_id = m.place_id)`;

/** The rows of each square, from the edge cache (an hour) or D1. Keyed by square, never by caller. */
async function cellRows(env: Env, ctx: ExecutionContext, origin: string, prefixes: string[]): Promise<Row[]> {
  const cache = caches.default;
  // v2: from the admin panel (hidden mosques, community mosques), so no square cached before it is used.
  const keys = prefixes.map((p) => new Request(`${origin}/__cache/cells/v2/${p}`));
  const hits = await Promise.all(keys.map((k) => cache.match(k)));
  const rows: Row[] = [];
  const missing: number[] = [];
  for (const [i, hit] of hits.entries()) {
    if (hit) rows.push(...(await hit.json<Row[]>()));
    else missing.push(i);
  }
  if (missing.length) {
    const statement = env.MOSQUES_DB.prepare(`${SELECT}\nWHERE m.cell >= ? AND m.cell < ? AND ${SERVED}`);
    const results = await env.MOSQUES_DB.batch<Row>(missing.map((i) => statement.bind(...prefixRange(prefixes[i]))));
    for (const [j, result] of results.entries()) {
      rows.push(...result.results);
      const body = JSON.stringify(result.results);
      const response = new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=3600' } });
      ctx.waitUntil(cache.put(keys[missing[j]], response));
    }
  }
  return rows;
}

/** A row as the API shows it. */
export function present(row: Row, distance?: number) {
  return {
    id: row.place_id,
    name: row.name,
    kind: row.kind,
    location: { lat: row.lat, lng: row.lng },
    ...(distance === undefined ? {} : { distance_m: Math.round(distance) }),
    address: row.address,
    country: row.country,
    photo: row.photo_url
      ? {
          url: row.photo_url,
          width: row.photo_width,
          height: row.photo_height,
          author: row.photo_author,
          licence: row.photo_licence,
          licence_url: row.photo_licence_url,
          source_page: row.photo_page,
        }
      : null,
    source: row.source,
  };
}

/** The credits for the sources among these mosques, in a fixed order. */
export function attribution(mosques: { source: Source }[]) {
  const seen = new Set(mosques.map((m) => m.source));
  return SOURCES.filter((s) => seen.has(s)).map((s) => ATTRIBUTION[s]);
}

export type NearbyQuery = { lat: number; lng: number; radius: number; limit: number; kind: 'mosque' | 'prayer_room' | null };

/** Mosques within the radius, closest first; exact distances from the caller's point. */
export async function nearby(env: Env, ctx: ExecutionContext, origin: string, q: NearbyQuery) {
  const { cells } = cover(q.lat, q.lng, q.radius);
  const found: { row: Row; distance: number }[] = [];
  for (const row of await cellRows(env, ctx, origin, cells)) {
    if (q.kind && row.kind !== q.kind) continue;
    const distance = haversine(q.lat, q.lng, row.lat, row.lng);
    if (distance <= q.radius) found.push({ row, distance });
  }
  found.sort((a, b) => a.distance - b.distance || (a.row.place_id < b.row.place_id ? -1 : 1));
  return found.slice(0, q.limit).map(({ row, distance }) => present(row, distance));
}

/** One mosque, or null if there is none we may show. */
export async function byId(env: Env, id: string) {
  const row = await env.MOSQUES_DB.prepare(`${SELECT}\nWHERE m.place_id = ? AND ${SERVED}`).bind(id).first<Row>();
  return row ? present(row) : null;
}
