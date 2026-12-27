// Copied from web/lib/forms/geo.ts (the website's Add a mosque form); keep the two the same.
/**
 * The mosques table files each mosque under its geohash cell of 6 characters (about 1.2 km by
 * 0.6 km; scripts/mosques-common.mjs). The same encoding, in TypeScript.
 */
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';
export const CELL_PRECISION = 6;

export function geohash(lat: number, lng: number, precision = CELL_PRECISION): string {
  let [latLo, latHi, lngLo, lngHi] = [-90, 90, -180, 180];
  let hash = '';
  let bits = 0;
  let ch = 0;
  let even = true;
  while (hash.length < precision) {
    if (even) {
      const mid = (lngLo + lngHi) / 2;
      if (lng >= mid) {
        ch = (ch << 1) | 1;
        lngLo = mid;
      } else {
        ch <<= 1;
        lngHi = mid;
      }
    } else {
      const mid = (latLo + latHi) / 2;
      if (lat >= mid) {
        ch = (ch << 1) | 1;
        latLo = mid;
      } else {
        ch <<= 1;
        latHi = mid;
      }
    }
    even = !even;
    if (++bits === 5) {
      hash += BASE32[ch];
      bits = 0;
      ch = 0;
    }
  }
  return hash;
}

/** Metres between two points (haversine). */
export function metres(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(bLat - aLat);
  const dLng = r(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The cells that a square of ±`radius` metres around a point touches. A cell is wider and taller
 * than 300 m everywhere people live, so the square's four corners name every cell it touches (at
 * most four). Exact cell matches use the table's cell index.
 */
export function cellsAround(lat: number, lng: number, radius: number): string[] {
  const dLat = radius / 111_320;
  const dLng = radius / (111_320 * Math.max(0.01, Math.cos((lat * Math.PI) / 180)));
  const clampLat = (v: number) => Math.max(-90, Math.min(90, v));
  const wrapLng = (v: number) => ((((v + 180) % 360) + 360) % 360) - 180;
  const corners = [
    [lat - dLat, lng - dLng],
    [lat - dLat, lng + dLng],
    [lat + dLat, lng - dLng],
    [lat + dLat, lng + dLng],
  ];
  return [...new Set(corners.map(([a, b]) => geohash(clampLat(a), wrapLng(b))))];
}
