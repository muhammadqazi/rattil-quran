'use server';

import { headers } from 'next/headers';

import { bindings, secret } from '@/lib/cf';
import { isLocale, LANGUAGES } from '@/lib/i18n/config';
import { cleanAnswer, cleanPlaces, NEARBY_LIMIT, NEARBY_RADII, PLACE_QUERY_MAX, roundPoint, type NearbyResult, type PlaceResult, type Radius } from '@/lib/nearby';

/**
 * Mosques near a point, for the Nearby mosques page, from our own API (api/) through the MOSQUE_API
 * service binding: a Worker-to-Worker call with the website's key, which never reaches the browser.
 *
 * A Server Action, so the point travels in a POST body and never in a URL, a log line or a referrer.
 * Next refuses actions from another origin; this also refuses a request with no Origin at all (Next
 * only warns), then applies 30 searches a minute per network address. The point is rounded to 4
 * decimals (about 11 m; the page already rounds it). Nothing here stores or logs the point or the
 * address: the address is only the name of the rate limiter's count and of the API's own.
 */
export async function findNearbyMosques(input: { lat: number; lng: number; radius: Radius; kind?: 'mosque' | 'prayer_room' | null }): Promise<NearbyResult> {
  const lat = input?.lat;
  const lng = input?.lng;
  const radius = input?.radius;
  const kind = input?.kind ?? null;
  if (
    typeof lat !== 'number' ||
    typeof lng !== 'number' ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180 ||
    !NEARBY_RADII.includes(radius) ||
    (kind !== null && kind !== 'mosque' && kind !== 'prayer_room')
  )
    return { ok: false, error: 'failed' };

  const h = await headers();
  if (!sameOrigin(h)) return { ok: false, error: 'failed' };

  const env = await bindings();
  const key = secret(env, 'RATTIL_API_KEY');
  if (!env?.MOSQUE_API || !key) return { ok: false, error: 'unavailable' };

  const visitor = h.get('cf-connecting-ip') ?? (process.env.NODE_ENV === 'development' ? '127.0.0.1' : '');
  // Without the visitor's address there is nothing to limit by; on Cloudflare it is always there.
  if (!visitor) return { ok: false, error: 'failed' };
  if (env.NEARBY_LIMIT) {
    try {
      if (!(await env.NEARBY_LIMIT.limit({ key: visitor })).success) return { ok: false, error: 'busy' };
    } catch {
      // A limiter that can't answer shouldn't stop a search; the API still limits each visitor.
    }
  }

  const point = roundPoint(lat, lng);
  try {
    const answer = await env.MOSQUE_API.nearby(key, { ...point, radius, limit: NEARBY_LIMIT, kind }, visitor);
    if (answer.status === 429) return { ok: false, error: 'busy' };
    if (answer.status !== 200) {
      // Only the status: a 401 means the key needs looking at, anything else is the API's.
      console.error('nearby mosques: the API answered', answer.status);
      return { ok: false, error: 'failed' };
    }
    return cleanAnswer(answer.body, radius);
  } catch (e) {
    // In next dev the binding has no API Worker behind it. Never the point or the address.
    if (process.env.NODE_ENV === 'development') return { ok: false, error: 'unavailable' };
    console.error('nearby mosques: the API call failed', (e as Error)?.name ?? 'error');
    return { ok: false, error: 'failed' };
  }
}

/**
 * Called from a page of this site: an Origin whose host is this site's, and (where the browser says,
 * as every current one does) a same-origin fetch. Next checks the Origin too, but lets a request
 * without one through.
 */
function sameOrigin(h: Headers): boolean {
  const origin = h.get('origin');
  const host = (h.get('x-forwarded-host') ?? h.get('host'))?.split(',')[0].trim();
  if (!origin || !host) return false;
  try {
    if (new URL(origin).host !== host) return false;
  } catch {
    return false;
  }
  const site = h.get('sec-fetch-site');
  return site === null || site === 'same-origin';
}

/** Who we are, for OpenStreetMap's Nominatim (its usage policy asks every application to say). */
const NOMINATIM_AGENT = 'RattilQuran/1.0 (https://ratilquran.com; dev@voultrex.com)';
/** How long a place search's answer is kept in the edge cache (keyed by a hash of the query). */
const PLACE_CACHE_SECONDS = 7 * 24 * 3600;

/**
 * Search a place, area or address, for Nearby mosques: asks OpenStreetMap's Nominatim from our
 * server, never from the browser, as its usage policy asks
 * (https://operations.osmfoundation.org/policies/nominatim/): only when the reader presses Search
 * (no search-as-you-type), identified by User-Agent and Referer, at most 50 a minute for the whole
 * site (NOMINATIM_LIMIT, one key; its policy is an absolute 1 a second) and 10 a minute per
 * visitor, with answers cached for 7 days so the same search isn't asked twice. Setting the Worker
 * variable PLACE_SEARCH=off switches it off without a deploy. What was typed is never logged; the
 * cache is keyed by its SHA-256 hash.
 */
export async function searchPlace(input: { query: string; lang: string }): Promise<PlaceResult> {
  const raw = typeof input?.query === 'string' ? input.query : '';
  const query = raw.normalize('NFKC').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (query.length < 2) return { ok: false, error: 'short' };
  if (query.length > PLACE_QUERY_MAX) return { ok: false, error: 'failed' };
  const lang = typeof input?.lang === 'string' && isLocale(input.lang) ? input.lang : 'en';

  const h = await headers();
  if (!sameOrigin(h)) return { ok: false, error: 'failed' };

  const env = await bindings();
  if ((env?.PLACE_SEARCH ?? process.env.PLACE_SEARCH ?? '').trim() === 'off') return { ok: false, error: 'unavailable' };

  const visitor = h.get('cf-connecting-ip') ?? (process.env.NODE_ENV === 'development' ? '127.0.0.1' : '');
  if (!visitor) return { ok: false, error: 'failed' };
  if (!(await allowed(env?.PLACE_LIMIT, visitor))) return { ok: false, error: 'busy' };

  // The same words in the same language: the same answer, from our cache, without asking again.
  const key = await sha256(`${lang}\n${query.toLowerCase()}`);
  const cache = edgeCache();
  const cacheKey = new Request(`https://ratilquran.com/__cache/places/v1/${key}`);
  try {
    const hit = await cache?.match(cacheKey);
    if (hit) return { ok: true, places: cleanPlaces(await hit.json()) };
  } catch {
    // A cache that can't answer: ask Nominatim instead.
  }

  if (!(await allowed(env?.NOMINATIM_LIMIT, 'nominatim'))) return { ok: false, error: 'busy' };
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '5');
  url.searchParams.set('addressdetails', '0');
  url.searchParams.set('accept-language', LANGUAGES[lang].tag);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': NOMINATIM_AGENT, Referer: 'https://ratilquran.com/', Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 429 || res.status === 403) {
      console.error('place search: Nominatim refused', res.status);
      return { ok: false, error: 'unavailable' };
    }
    if (!res.ok) {
      console.error('place search: Nominatim answered', res.status);
      return { ok: false, error: 'failed' };
    }
    const body: unknown = await res.json();
    const places = cleanPlaces(body);
    // Only what the page shows is kept, for 7 days.
    const kept = places.map((p) => ({ name: p.name, display_name: [p.name, p.label].filter(Boolean).join(', '), lat: String(p.lat), lon: String(p.lng) }));
    try {
      await cache?.put(cacheKey, new Response(JSON.stringify(kept), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `max-age=${PLACE_CACHE_SECONDS}` } }));
    } catch {
      // Not cached this time.
    }
    return { ok: true, places };
  } catch (e) {
    // Never the query.
    console.error('place search: Nominatim call failed', (e as Error)?.name ?? 'error');
    return { ok: false, error: 'failed' };
  }
}

/** A rate limiter's answer; a missing or failing limiter lets the request through (the other limits still apply). */
async function allowed(limiter: { limit(o: { key: string }): Promise<{ success: boolean }> } | undefined, key: string): Promise<boolean> {
  if (!limiter) return true;
  try {
    return (await limiter.limit({ key })).success;
  } catch {
    return true;
  }
}

/** The Workers edge cache, or null where there is none (next dev under Node). */
function edgeCache(): Cache | null {
  const c = (globalThis as { caches?: CacheStorage & { default?: Cache } }).caches;
  return c?.default ?? null;
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
