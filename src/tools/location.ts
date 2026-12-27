import * as Location from 'expo-location';

import { createPersistedState } from '@/utils/persisted-state';

export type Place = {
  latitude: number;
  longitude: number;
  name: string;
  /** ISO country code, used to pick the local prayer-time convention. */
  country: string | null;
  source: 'device' | 'city';
};

const isPlace = (v: unknown): v is Place =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as Place).latitude === 'number' &&
  typeof (v as Place).longitude === 'number' &&
  typeof (v as Place).name === 'string';

/** Where prayer times and the Qibla are calculated for. `null` until the reader chooses. */
export const place = createPersistedState<Place | null>('place', null, (v): v is Place | null => v === null || isPlace(v));

/** Major cities to choose from when location access is off. */
export const CITIES: Place[] = [
  ['Makkah', 21.4225, 39.8262, 'SA'],
  ['Madinah', 24.4672, 39.6111, 'SA'],
  ['Riyadh', 24.7136, 46.6753, 'SA'],
  ['Jeddah', 21.5433, 39.1728, 'SA'],
  ['Doha', 25.2854, 51.531, 'QA'],
  ['Dubai', 25.2048, 55.2708, 'AE'],
  ['Abu Dhabi', 24.4539, 54.3773, 'AE'],
  ['Kuwait City', 29.3759, 47.9774, 'KW'],
  ['Manama', 26.2285, 50.586, 'BH'],
  ['Muscat', 23.588, 58.3829, 'OM'],
  ['Amman', 31.9539, 35.9106, 'JO'],
  ['Jerusalem', 31.7683, 35.2137, 'PS'],
  ['Cairo', 30.0444, 31.2357, 'EG'],
  ['Istanbul', 41.0082, 28.9784, 'TR'],
  ['Tehran', 35.6892, 51.389, 'IR'],
  ['Baghdad', 33.3152, 44.3661, 'IQ'],
  ['Karachi', 24.8607, 67.0011, 'PK'],
  ['Lahore', 31.5204, 74.3587, 'PK'],
  ['Islamabad', 33.6844, 73.0479, 'PK'],
  ['Delhi', 28.6139, 77.209, 'IN'],
  ['Dhaka', 23.8103, 90.4125, 'BD'],
  ['Kuala Lumpur', 3.139, 101.6869, 'MY'],
  ['Jakarta', -6.2088, 106.8456, 'ID'],
  ['Singapore', 1.3521, 103.8198, 'SG'],
  ['Casablanca', 33.5731, -7.5898, 'MA'],
  ['Algiers', 36.7538, 3.0588, 'DZ'],
  ['Tunis', 36.8065, 10.1815, 'TN'],
  ['Lagos', 6.5244, 3.3792, 'NG'],
  ['Nairobi', -1.2921, 36.8219, 'KE'],
  ['London', 51.5074, -0.1278, 'GB'],
  ['Paris', 48.8566, 2.3522, 'FR'],
  ['Berlin', 52.52, 13.405, 'DE'],
  ['New York', 40.7128, -74.006, 'US'],
  ['Toronto', 43.6532, -79.3832, 'CA'],
  ['Sydney', -33.8688, 151.2093, 'AU'],
].map(([name, latitude, longitude, country]) => ({
  name: name as string,
  latitude: latitude as number,
  longitude: longitude as number,
  country: country as string,
  source: 'city' as const,
}));

export type LocateResult = { ok: true; place: Place } | { ok: false; reason: 'denied' | 'unavailable' };

/** A name that is only the coordinates ("25.29, 51.53"): the city couldn't be named when the place was saved. */
export const looksLikeCoordinates = (name: string) => /^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(name.trim());

const coordinatesName = (latitude: number, longitude: number) => `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`;

/**
 * The city at a point, from the phone's geocoder. It fails now and then (no signal, too many requests,
 * an Android phone without a geocoding service), so it is tried twice; then the nearest of our cities
 * within 60 km stands in. Null when neither knows the place.
 */
async function nameOf(latitude: number, longitude: number): Promise<{ name: string; country: string | null } | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const [geo] = await Location.reverseGeocodeAsync({ latitude, longitude });
      const name = geo?.city ?? geo?.district ?? geo?.subregion ?? geo?.region ?? geo?.country;
      if (name) return { name, country: geo?.isoCountryCode ?? null };
    } catch {
      // Tried again below, then the city list.
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 1500));
  }
  const near = CITIES.map((c) => ({ c, km: kmBetween(c, { latitude, longitude }) })).sort((a, b) => a.km - b.km)[0];
  return near && near.km <= 60 ? { name: near.c.name, country: near.c.country } : null;
}

/** Asks for location access (once), then saves the device's place with its city name. */
export async function locateDevice(): Promise<LocateResult> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') return { ok: false, reason: 'denied' };
  try {
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600 * 1000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    const { latitude, longitude } = pos.coords;
    // A name is nice to have; the coordinates are what matter (and an unnamed place is named later).
    const named = await nameOf(latitude, longitude);
    const found: Place = {
      latitude,
      longitude,
      name: named?.name ?? coordinatesName(latitude, longitude),
      country: named?.country ?? null,
      source: 'device',
    };
    place.set(found);
    return { ok: true, place: found };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

const kmBetween = (a: Place, b: { latitude: number; longitude: number }) => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

/**
 * When the reader chose "use my location", quietly follow them when they travel (only if
 * permission is already granted, so this never prompts), and name a place that was saved as bare
 * coordinates. Returns true if the place changed.
 */
export async function refreshDeviceLocation(): Promise<boolean> {
  const current = place.get();
  if (current?.source !== 'device') return false;
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) return false;
    // Only the position the phone already knows: asking for a fresh fix can pop up system
    // dialogs (Android's "Location Accuracy") at launch.
    const pos = await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600 * 1000 });
    if (!pos || kmBetween(current, pos.coords) < 5) {
      // Still here: if the city couldn't be named last time, try again.
      if (!looksLikeCoordinates(current.name)) return false;
      const named = await nameOf(current.latitude, current.longitude);
      if (!named) return false;
      place.set({ ...current, name: named.name, country: named.country ?? current.country });
      return true;
    }
    const { latitude, longitude } = pos.coords;
    const named = await nameOf(latitude, longitude);
    // Naming failed: a short move keeps the city's name rather than turning it into coordinates.
    const nearby = kmBetween(current, pos.coords) < 30 && !looksLikeCoordinates(current.name);
    place.set({
      latitude,
      longitude,
      name: named?.name ?? (nearby ? current.name : coordinatesName(latitude, longitude)),
      country: named?.country ?? current.country,
      source: 'device',
    });
    return true;
  } catch {
    return false;
  }
}
