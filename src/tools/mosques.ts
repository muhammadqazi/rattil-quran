import * as Location from 'expo-location';

import { CITIES } from '@/tools/location';

/**
 * Nearby mosques, from the Rattil Quran API (api.ratilquran.com, the same data as the website).
 * The point is rounded to about 100 m before it is sent, and only when the reader opens the screen;
 * the API keeps no record of where anyone searched.
 */

/** A development build may point at a local relay instead (EXPO_PUBLIC_RATTIL_API_DEV, never set for releases). */
const API = `${(__DEV__ && process.env.EXPO_PUBLIC_RATTIL_API_DEV) || 'https://api.ratilquran.com'}/v1/mosques/nearby`;
/** The app's own key (a service account, separate from the website's). Set in .env.local for builds. */
const KEY = process.env.EXPO_PUBLIC_RATTIL_API_KEY ?? '';
/** The API's largest radius and page. */
const RADIUS_M = 15_000;
const LIMIT = 50;

export const ADD_MOSQUE_URL = 'https://ratilquran.com/mosques/add';

export type Mosque = {
  id: string;
  name: string;
  kind: 'mosque' | 'prayer_room';
  location: { lat: number; lng: number };
  distance_m: number;
  address: string | null;
  photo: {
    url: string;
    author: string | null;
    licence: string | null;
    licence_url: string | null;
    source_page: string | null;
  } | null;
};

/** The credit each data source asks for, as the API returns it. */
export type Credit = { source: string; text: string; licence: string; licence_url: string };

export type Point = { lat: number; lng: number };

export type NearbyResult = { ok: true; mosques: Mosque[]; credits: Credit[] } | { ok: false; reason: 'offline' | 'busy' };

/** About 100 m: close enough to sort by distance, not enough to say which house someone is in. */
const round = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Settles with `fallback` after `ms` if `work` hasn't. A network that swallows the connection (some
 * office and school filters do) must never leave the screen loading forever.
 */
function within<T>(ms: number, work: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    work.catch(() => fallback),
    new Promise<T>((resolve) => {
      timer = setTimeout(() => resolve(fallback), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

/** Mosques around a point, closest first. Gives up after 8 s. */
export function fetchNearby(at: Point): Promise<NearbyResult> {
  return within(8_000, load(at), { ok: false, reason: 'offline' });
}

async function load(at: Point): Promise<NearbyResult> {
  if (!KEY) {
    if (__DEV__) console.warn('EXPO_PUBLIC_RATTIL_API_KEY is not set; Nearby mosques cannot load.');
    return { ok: false, reason: 'offline' };
  }
  const url = `${API}?lat=${round(at.lat)}&lng=${round(at.lng)}&radius=${RADIUS_M}&limit=${LIMIT}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7_500);
  try {
    const res = await fetch(url, { headers: { 'X-API-Key': KEY, Accept: 'application/json' }, signal: controller.signal });
    if (res.status === 429) return { ok: false, reason: 'busy' };
    if (!res.ok) return { ok: false, reason: 'offline' };
    const body = (await res.json()) as { mosques: Mosque[]; attribution: Credit[] };
    return { ok: true, mosques: body.mosques ?? [], credits: body.attribution ?? [] };
  } catch {
    return { ok: false, reason: 'offline' };
  } finally {
    clearTimeout(timer);
  }
}

export type LocateNow = { ok: true; at: Point } | { ok: false; reason: 'denied' | 'unavailable' };

/**
 * Where the phone is now, asking for access if needed. Mosques within 15 km only need a rough
 * point, so a fix up to 30 minutes old will do, and a fresh one asks for low accuracy (Wi-Fi and
 * cell towers answer in about a second; GPS indoors can take half a minute). The saved
 * prayer-times place is left as it is.
 */
export async function currentPoint(): Promise<LocateNow> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return { ok: false, reason: 'denied' };
  try {
    const pos =
      (await within(2_000, Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000, requiredAccuracy: 2000 }), null)) ??
      // Give up after 8 s rather than leave the reader waiting.
      (await within(8_000, Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }), null));
    if (!pos) return { ok: false, reason: 'unavailable' };
    return { ok: true, at: { lat: pos.coords.latitude, lng: pos.coords.longitude } };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

/** Where the phone is, only if access is already granted (asks nothing, quick or null). */
export async function knownPoint(): Promise<Point | null> {
  if (!(await hasLocationAccess())) return null;
  const pos = await within(2_000, Location.getLastKnownPositionAsync({ maxAge: 30 * 60 * 1000 }), null);
  return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
}

export type PlaceHit = { name: string; at: Point };

/** Accents and case set aside, so "jamia" finds "Jāmiʿ" and "doha" finds "Doha". */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u02bb\u02bc\u02be\u02bf'’ʿʾ]/g, '')
    .toLowerCase()
    .trim();

/** Cities from the app's own list whose names start with (or contain) what was typed: instant and offline. */
export function cityMatches(query: string): PlaceHit[] {
  const q = fold(query);
  if (q.length < 2) return [];
  return CITIES.filter((c) => fold(c.name).includes(q))
    .sort((a, b) => Number(!fold(b.name).startsWith(q)) - Number(!fold(a.name).startsWith(q)))
    .slice(0, 4)
    .map((c) => ({ name: c.name, at: { lat: c.latitude, lng: c.longitude } }));
}

/**
 * A typed place (a town, a district, an address) from the phone's own geocoder (Apple's or Google's,
 * not Rattil's server). Null when it isn't found, the phone has no geocoder, or 8 s pass.
 */
export async function findPlace(query: string): Promise<PlaceHit | null> {
  const name = query.trim();
  if (!name) return null;
  const [hit] = await within(8_000, Location.geocodeAsync(name), []);
  return hit ? { name, at: { lat: hit.latitude, lng: hit.longitude } } : null;
}

/** Whether location access is already granted (asks nothing). */
export async function hasLocationAccess(): Promise<boolean> {
  try {
    return (await Location.getForegroundPermissionsAsync()).status === 'granted';
  } catch {
    return false;
  }
}

/** The add-a-mosque form on the website, with its pin at this point (after the #, so it never reaches the server). */
export const addMosqueUrl = (at: Point | null) => (at ? `${ADD_MOSQUE_URL}#lat=${round(at.lat)}&lng=${round(at.lng)}` : ADD_MOSQUE_URL);
