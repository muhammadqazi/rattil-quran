// Geohash, the map squares mosques are filed under (mosques.cell, 6 characters), and the squares to read
// for a search around a point. Same encoding as web/scripts/mosques-common.mjs.
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

/** Length of mosques.cell. */
export const CELL_LENGTH = 6;
/** Earth's radius in metres, for distances and for the squares a circle can reach. */
export const EARTH_RADIUS = 6371000;

const RAD = Math.PI / 180;

export function encode(lat: number, lng: number, precision = CELL_LENGTH): string {
  let [latLo, latHi, lngLo, lngHi] = [-90, 90, -180, 180];
  let hash = '';
  let bits = 0;
  let ch = 0;
  let even = true;
  while (hash.length < precision) {
    if (even) {
      const mid = (lngLo + lngHi) / 2;
      if (lng >= mid) ((ch = (ch << 1) | 1), (lngLo = mid));
      else ((ch <<= 1), (lngHi = mid));
    } else {
      const mid = (latLo + latHi) / 2;
      if (lat >= mid) ((ch = (ch << 1) | 1), (latLo = mid));
      else ((ch <<= 1), (latHi = mid));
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

/** Bits of longitude and latitude in a geohash of this length (longitude takes the odd one). */
const lngBits = (length: number) => Math.ceil((5 * length) / 2);
const latBits = (length: number) => Math.floor((5 * length) / 2);

/** Degrees a square of this length covers: [latitude, longitude]. */
export function span(length: number): [number, number] {
  return [180 / 2 ** latBits(length), 360 / 2 ** lngBits(length)];
}

/** The square as a row (from the south pole) and a column (from 180° W). */
export function toGrid(hash: string): { row: number; col: number } {
  let row = 0;
  let col = 0;
  let even = true;
  for (const c of hash) {
    const v = BASE32.indexOf(c);
    if (v < 0) throw new Error(`not a geohash: ${hash}`);
    for (let bit = 4; bit >= 0; bit--) {
      const b = (v >> bit) & 1;
      if (even) col = col * 2 + b;
      else row = row * 2 + b;
      even = !even;
    }
  }
  return { row, col };
}

export function fromGrid(row: number, col: number, length: number): string {
  const total = 5 * length;
  let hash = '';
  let ch = 0;
  let lngLeft = lngBits(length);
  let latLeft = latBits(length);
  for (let i = 0; i < total; i++) {
    // Bits go longitude, latitude, longitude …, most significant first.
    const b = i % 2 === 0 ? (col >> --lngLeft) & 1 : (row >> --latLeft) & 1;
    ch = (ch << 1) | b;
    if (i % 5 === 4) ((hash += BASE32[ch]), (ch = 0));
  }
  return hash;
}

/**
 * The square and the up to 8 around it. Columns wrap across 180°; there is nothing north of the top row
 * or south of the bottom row, so a square on the poles' edge has 5 around it.
 */
export function block(hash: string): string[] {
  const { row, col } = toGrid(hash);
  const rows = 2 ** latBits(hash.length);
  const cols = 2 ** lngBits(hash.length);
  const out = new Set<string>();
  for (const dr of [-1, 0, 1]) {
    const r = row + dr;
    if (r < 0 || r >= rows) continue;
    for (const dc of [-1, 0, 1]) out.add(fromGrid(r, (col + dc + cols) % cols, hash.length));
  }
  return [...out];
}

/**
 * The squares to read so that every place within `radius` metres of the point is in one of them.
 * The circle reaches `radius / R` of latitude and asin(sin(radius / R) / cos(lat)) of longitude (wider
 * nearer the poles), so the longest length whose square is at least that tall and that wide does it
 * with the 3×3 block around the point. A circle over a pole takes every square of the first length in
 * the rows it touches (only within a few kilometres of a pole, where there are no mosques).
 */
export function cover(lat: number, lng: number, radius: number): { length: number; cells: string[] } {
  const reach = radius / EARTH_RADIUS;
  const dLat = reach / RAD;
  const overPole = Math.abs(lat) + dLat >= 90;
  const dLng = overPole ? 360 : Math.asin(Math.min(1, Math.sin(reach) / Math.cos(lat * RAD))) / RAD;
  for (let length = CELL_LENGTH; length >= 1 && !overPole; length--) {
    const [h, w] = span(length);
    if (h >= dLat && w >= dLng) return { length, cells: block(encode(lat, lng, length)) };
  }
  const low = toGrid(encode(Math.max(-90, lat - dLat), 0, 1)).row;
  const high = toGrid(encode(Math.min(90, lat + dLat), 0, 1)).row;
  const cells: string[] = [];
  for (let r = low; r <= high; r++) for (let c = 0; c < 2 ** lngBits(1); c++) cells.push(fromGrid(r, c, 1));
  return { length: 1, cells };
}

/** Index range for every cell starting with `prefix`: cell >= low AND cell < high ('~' sorts after 'z'). */
export const prefixRange = (prefix: string): [string, string] => [prefix, `${prefix}~`];

/** Metres between two points along the Earth's surface (haversine). */
export function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const s = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lng2 - lng1) * RAD) / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.asin(Math.min(1, Math.sqrt(s)));
}
