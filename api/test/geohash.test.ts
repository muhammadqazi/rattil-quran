import { describe, expect, it } from 'vitest';
import { block, cover, encode, fromGrid, haversine, prefixRange, span, toGrid } from '../src/geohash';

const RAD = Math.PI / 180;

/** The point `metres` from (lat, lng) on a bearing (degrees), on the same sphere as haversine. */
function destination(lat: number, lng: number, metres: number, bearing: number): [number, number] {
  const d = metres / 6371000;
  const [φ1, λ1, θ] = [lat * RAD, lng * RAD, bearing * RAD];
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(d) + Math.cos(φ1) * Math.sin(d) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(d) * Math.cos(φ1), Math.cos(d) - Math.sin(φ1) * Math.sin(φ2));
  return [φ2 / RAD, ((((λ2 / RAD + 540) % 360) + 360) % 360) - 180];
}

describe('geohash', () => {
  it('encodes like the loaders (rows checked against rattil-mosques)', () => {
    expect(encode(22.708075, 75.874249)).toBe('tsjcnt');
    expect(encode(38.52396, 27.044493)).toBe('swg5pm');
    expect(encode(23.789934, 90.359856)).toBe('wh0r24');
    expect(encode(69.654139, 18.959889)).toBe('ukmkr2');
  });

  it('turns squares into rows and columns and back', () => {
    for (let i = 0; i < 200; i++) {
      const hash = encode(Math.random() * 180 - 90, Math.random() * 360 - 180, 1 + (i % 6));
      const { row, col } = toGrid(hash);
      expect(fromGrid(row, col, hash.length)).toBe(hash);
    }
  });

  it('has square sizes of the standard geohash', () => {
    expect(span(6)).toEqual([180 / 2 ** 15, 360 / 2 ** 15]);
    expect(span(5)).toEqual([180 / 2 ** 12, 360 / 2 ** 13]);
    expect(span(1)).toEqual([45, 45]);
  });

  it('gives the 8 squares around one, each one square away', () => {
    const cells = block('gcpvj');
    expect(new Set(cells).size).toBe(9);
    const { row, col } = toGrid('gcpvj');
    for (const c of cells) {
      const g = toGrid(c);
      expect(Math.abs(g.row - row)).toBeLessThanOrEqual(1);
      expect(Math.abs(g.col - col)).toBeLessThanOrEqual(1);
    }
  });

  it('wraps across 180°', () => {
    const west = encode(-16.5, 179.995, 5);
    const east = encode(-16.5, -179.995, 5);
    expect(block(west)).toContain(east);
    expect(block(east)).toContain(west);
    expect(block(west)).toHaveLength(9);
  });

  it('has nothing beyond the poles', () => {
    expect(block(encode(89.99, 10, 3))).toHaveLength(6);
    expect(block(encode(-89.99, 10, 3))).toHaveLength(6);
    // The first length has only 8 columns; still no square is repeated.
    expect(new Set(block('b')).size).toBe(block('b').length);
  });

  it('picks the longest length whose square the circle cannot cross', () => {
    expect(cover(51.5072, -0.1276, 3000).length).toBe(5); // London
    expect(cover(52.5, -1.89, 3000).length).toBe(4); // further north, squares are narrower in metres
    expect(cover(51.5, 0, 100).length).toBe(6);
    expect(cover(0, 0, 15000).length).toBe(4);
    expect(cover(69.654, 18.96, 15000).length).toBe(3); // Tromsø
    expect(cover(51.5, 0, 3000).cells).toHaveLength(9);
  });

  it('takes the whole row of first-length squares when the circle reaches over a pole', () => {
    const { length, cells } = cover(89.995, -135, 2000);
    expect(length).toBe(1);
    expect(cells.sort()).toEqual(['b', 'c', 'f', 'g', 'u', 'v', 'y', 'z']);
    expect(cover(-89.999, 0, 15000).cells.sort()).toEqual(['0', '1', '4', '5', 'h', 'j', 'n', 'p']);
  });

  it('covers every point within the radius (random points, all latitudes, across 180°)', () => {
    const cases: [number, number, number][] = [
      [51.5072, -0.1276, 3000],
      [-16.5, 179.999, 3000],
      [-16.5, -180, 15000],
      [69.654, 18.96, 15000],
      [83.4, 120.2, 15000],
      [89.9, 0, 15000],
      [0, 0, 1],
    ];
    for (let i = 0; i < 60; i++) cases.push([Math.random() * 178 - 89, Math.random() * 360 - 180, 1 + Math.random() * 14999]);
    for (const [lat, lng, radius] of cases) {
      const { length, cells } = cover(lat, lng, radius);
      const set = new Set(cells);
      for (let j = 0; j < 72; j++) {
        const [la, ln] = destination(lat, lng, radius * (j % 3 === 0 ? 0.999 : Math.random()), j * 5);
        expect(set.has(encode(la, ln, length)), `${lat},${lng} r=${radius}: ${la},${ln}`).toBe(true);
      }
    }
  });

  it('reads a prefix as an index range', () => {
    expect(prefixRange('gcpvz')).toEqual(['gcpvz', 'gcpvz~']);
    expect('gcpvzz' < 'gcpvz~' && 'gcpvzz' >= 'gcpvz' && !('gcpw00' < 'gcpvz~')).toBe(true);
  });

  it('measures metres along the surface', () => {
    expect(haversine(0, 0, 1, 0)).toBeCloseTo(111194.9, 0);
    expect(haversine(-16.5, 179.995, -16.5, -179.995)).toBeCloseTo(1066, -1);
    expect(haversine(89.995, 45, 89.995, -135)).toBeCloseTo(1112, -1);
  });
});
