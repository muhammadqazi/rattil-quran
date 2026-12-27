import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import worker from '../src/index';
import { cover, encode } from '../src/geohash';
import { addAccount, addKey } from './accounts';
import { KEYS } from './keys';

const ORIGIN = 'https://api.ratilquran.com';
let ip = 0;

/** A request from its own network address, so the per-address limit only matters where it is tested. */
function call(path: string, { key = KEYS.general.key as string | null, method = 'GET', headers = {} as Record<string, string> } = {}) {
  const h = new Headers({ 'CF-Connecting-IP': `198.51.100.${++ip % 250}`, ...headers });
  if (key && !h.has('X-API-Key')) h.set('Authorization', `Bearer ${key}`);
  return exports.default.fetch(new Request(ORIGIN + path, { method, headers: h }));
}

type Mosque = { id: string; distance_m: number; kind: string; photo: Record<string, unknown> | null; source: string };
type Nearby = { query: Record<string, unknown>; mosques: Mosque[]; attribution: { source: string }[]; photos: string };
type Problem = { type: string; title: string; status: number; detail: string; param?: string };

async function ids(path: string) {
  const res = await call(path);
  expect(res.status).toBe(200);
  return ((await res.json()) as Nearby).mosques.map((m) => m.id);
}

const SECURITY = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'cross-origin',
};
const expectSecurity = (res: Response) => {
  for (const [name, value] of Object.entries(SECURITY)) expect(res.headers.get(name), name).toBe(value);
};

async function expectProblem(res: Response, status: number, param?: string) {
  expect(res.status).toBe(status);
  expectSecurity(res);
  expect(res.headers.get('Content-Type')).toMatch(/^application\/problem\+json/);
  expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
  expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
  const body = (await res.json()) as Problem;
  expect(body).toMatchObject({ status, type: expect.stringMatching(/^https:\/\/developers\.ratilquran\.com\/docs\/errors#/), title: expect.any(String), detail: expect.any(String) });
  if (param) expect(body.param).toBe(param);
  return body;
}

const NEVER = ['ChIJgoogle0000000001', 'osm:node/1006', 'osm:node/1005'];

describe('open endpoints', () => {
  it('answers health without a key, for HEAD too', async () => {
    const res = await call('/v1/health', { key: null });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect((await call('/v1/health', { key: null, method: 'HEAD' })).status).toBe(200);
  });

  it('keeps crawlers out', async () => {
    const res = await call('/robots.txt', { key: null });
    expect(await res.text()).toBe('User-agent: *\nDisallow: /\n');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex');
  });

  it('publishes the OpenAPI document and points to the docs', async () => {
    const spec = (await (await call('/openapi.json', { key: null })).json()) as { openapi: string; paths: Record<string, unknown> };
    expect(spec.openapi).toBe('3.1.0');
    expect(Object.keys(spec.paths)).toEqual(expect.arrayContaining(['/v1/mosques/nearby', '/v1/mosques/{id}', '/v1/health']));
    expect(await (await call('/', { key: null })).json()).toMatchObject({ docs: 'https://developers.ratilquran.com' });
  });

  it('answers CORS preflights', async () => {
    const res = await call('/v1/mosques/nearby', { key: null, method: 'OPTIONS' });
    expect(res.status).toBe(204);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(res.headers.get('Access-Control-Allow-Headers')).toMatch(/Authorization/);
    expect(res.headers.get('Access-Control-Allow-Methods')).toMatch(/GET/);
  });

  it('refuses other methods and unknown paths', async () => {
    const res = await call('/v1/health', { method: 'POST' });
    await expectProblem(res, 405);
    expect(res.headers.get('Allow')).toContain('GET');
    await expectProblem(await call('/v2/anything'), 404);
  });
});

describe('security', () => {
  it('sends the security headers on every kind of answer', async () => {
    for (const res of [
      await call('/v1/health', { key: null }),
      await call('/v1/mosques/osm:way/1001'),
      await call('/v1/mosques/nearby', { key: null, method: 'OPTIONS' }),
      await call('/robots.txt', { key: null }),
      await call('/openapi.json', { key: null }),
      await call('/nowhere'),
    ])
      expectSecurity(res);
  });

  it('publishes security.txt (RFC 9116)', async () => {
    const res = await call('/.well-known/security.txt', { key: null });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('text/plain; charset=utf-8');
    const text = await res.text();
    expect(text.split('\n')).toEqual([
      'Contact: mailto:dev@voultrex.com',
      'Contact: https://ratilquran.com/contact?subject=api',
      'Expires: 2027-10-20T00:00:00.000Z',
      'Preferred-Languages: en, ar',
      'Canonical: https://api.ratilquran.com/.well-known/security.txt',
      '',
    ]);
    expect(Date.parse('2027-10-20T00:00:00.000Z')).toBeGreaterThan(Date.now());
  });
});

describe('API keys', () => {
  it('needs a key', async () => {
    const res = await call('/v1/mosques/nearby?lat=51.5&lng=0', { key: null });
    await expectProblem(res, 401);
    expect(res.headers.get('WWW-Authenticate')).toMatch(/^Bearer/);
  });

  it('refuses wrong, malformed, revoked and banned keys alike', async () => {
    for (const key of ['rtl_live_' + 'x'.repeat(32), 'not-a-key', KEYS.revoked.key, KEYS.banned.key])
      await expectProblem(await call('/v1/mosques/nearby?lat=51.5&lng=0', { key }), 401);
  });

  it('refuses the keys of a suspended account until the suspension ends', async () => {
    await addAccount({ id: 'user_suspended', suspendedUntil: Date.now() + 3_600_000, suspendReason: 'Creating and deleting keys repeatedly' });
    await addAccount({ id: 'user_was_suspended', suspendedUntil: Date.now() - 1000, suspendReason: 'Creating and deleting keys repeatedly' });
    await expectProblem(await call('/v1/mosques/osm:way/1001', { key: await addKey('user_suspended') }), 401);
    expect((await call('/v1/mosques/osm:way/1001', { key: await addKey('user_was_suspended') })).status).toBe(200);
  });

  it('takes the key in X-API-Key too', async () => {
    const res = await call('/v1/mosques/nearby?lat=51.5&lng=0', { key: null, headers: { 'X-API-Key': KEYS.general.key } });
    expect(res.status).toBe(200);
  });

  it('remembers a lookup for a minute, found or not', async () => {
    const res = await call('/v1/mosques/nearby?lat=51.5&lng=0', { key: KEYS.cached.key });
    expect(res.status).toBe(200);
    await env.DEV_DB.prepare('UPDATE api_key SET revoked_at = 1 WHERE id = ?').bind(KEYS.cached.id).run();
    expect((await call('/v1/mosques/nearby?lat=51.5&lng=0', { key: KEYS.cached.key })).status).toBe(200);
  });

  it('writes last_used_on on the first request of the day', async () => {
    expect((await call('/v1/mosques/nearby?lat=51.5&lng=0', { key: KEYS.lastUsed.key })).status).toBe(200);
    const today = new Date().toISOString().slice(0, 10);
    let lastUsed: string | null = null;
    for (let i = 0; i < 50 && lastUsed !== today; i++) {
      lastUsed = await env.DEV_DB.prepare('SELECT last_used_on FROM api_key WHERE id = ?').bind(KEYS.lastUsed.id).first<string>('last_used_on');
      if (lastUsed !== today) await new Promise((r) => setTimeout(r, 20));
    }
    expect(lastUsed).toBe(today);
  });
});

describe('limits', () => {
  it("sends the account's day limit headers on keyed answers", async () => {
    const res = await call('/v1/mosques/nearby?lat=51.5&lng=0');
    expect(res.headers.get('X-RateLimit-Limit')).toBe('5000');
    const remaining = Number(res.headers.get('X-RateLimit-Remaining'));
    expect(remaining).toBeLessThan(5000);
    const midnight = Math.ceil(Date.now() / 86_400_000) * 86_400;
    expect(Number(res.headers.get('X-RateLimit-Reset'))).toBe(midnight);
    expect(res.headers.get('Cache-Control')).toBe('private, no-store');
    // Another key of the same account draws on the same count.
    const other = await call('/v1/mosques/nearby?lat=51.5&lng=0', { key: KEYS.cached.key });
    expect(other.headers.get('X-RateLimit-Limit')).toBe('5000');
    expect(Number(other.headers.get('X-RateLimit-Remaining'))).toBe(remaining - 1);
  });

  it("shares the account's day limit across its keys, until midnight UTC", async () => {
    // user_small may make 3 requests a day, whichever of its two keys is used.
    const remaining: (string | null)[] = [];
    for (const key of [KEYS.smallA.key, KEYS.smallB.key, KEYS.smallA.key]) {
      const res = await call('/v1/mosques/nearby?lat=51.5&lng=0', { key });
      expect(res.status).toBe(200);
      expect(res.headers.get('X-RateLimit-Limit')).toBe('3');
      remaining.push(res.headers.get('X-RateLimit-Remaining'));
    }
    expect(remaining).toEqual(['2', '1', '0']);
    for (const key of [KEYS.smallB.key, KEYS.smallA.key]) {
      const res = await call('/v1/mosques/nearby?lat=51.5&lng=0', { key });
      const body = await expectProblem(res, 429);
      expect(body.detail).toBe('This account has made its 3 requests for today (UTC), across all its keys. The count starts again at midnight UTC.');
      expect(res.headers.get('X-RateLimit-Limit')).toBe('3');
      expect(res.headers.get('X-RateLimit-Remaining')).toBe('0');
      const toMidnight = Math.ceil(Date.now() / 86_400_000) * 86_400 - Date.now() / 1000;
      expect(Math.abs(Number(res.headers.get('Retry-After')) - toMidnight)).toBeLessThan(5);
    }
    // Another account is unaffected.
    expect((await call('/v1/mosques/nearby?lat=51.5&lng=0')).status).toBe(200);
  });

  it('does not count bad requests or unknown mosques, but still says where the account stands', async () => {
    await addAccount({ id: 'user_uncounted', dayLimit: 5 });
    const key = await addKey('user_uncounted');
    for (const path of ['/v1/mosques/nearby?lat=91&lng=0', '/v1/mosques/nearby?lng=0', '/v1/mosques/osm:node/999999', '/v1/mosques/not-an-id']) {
      const res = await call(path, { key });
      expect([400, 404]).toContain(res.status);
      expect(res.headers.get('X-RateLimit-Limit')).toBe('5');
      expect(res.headers.get('X-RateLimit-Remaining')).toBe('5');
      expect(Number(res.headers.get('X-RateLimit-Reset'))).toBe(Math.ceil(Date.now() / 86_400_000) * 86_400);
    }
    const ok = await call('/v1/mosques/osm:way/1001', { key });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('X-RateLimit-Remaining')).toBe('4');
    expect((await call('/v1/mosques/nearby?lat=51.5&lng=0', { key })).headers.get('X-RateLimit-Remaining')).toBe('3');
  });

  it("tells the abuse guard once a day when an account reaches its day limit", async () => {
    await addAccount({ id: 'user_one_a_day', dayLimit: 1 });
    const key = await addKey('user_one_a_day');
    expect((await call('/v1/health', { key: null })).status).toBe(200);
    expect((await call('/v1/mosques/osm:way/1001', { key })).status).toBe(200);
    for (let i = 0; i < 3; i++) await expectProblem(await call('/v1/mosques/osm:way/1001', { key }), 429);
    const rows = async () =>
      (await env.DEV_DB.prepare("SELECT detail FROM abuse_event WHERE kind = 'day_limit' AND user_id = ?").bind('user_one_a_day').all<{ detail: string }>()).results;
    let found: { detail: string }[] = [];
    for (let i = 0; i < 50 && found.length === 0; i++) {
      found = await rows();
      if (!found.length) await new Promise((r) => setTimeout(r, 20));
    }
    await new Promise((r) => setTimeout(r, 100));
    found = await rows();
    expect(found).toHaveLength(1);
    expect(JSON.parse(found[0].detail)).toEqual({ day: new Date().toISOString().slice(0, 10), limit: 1 });
  });

  it('refuses more than 60 requests a minute from one network address, whatever the key', async () => {
    const statuses: number[] = [];
    let last: Response | undefined;
    for (let i = 0; i < 61; i++) {
      const key = [KEYS.general.key, KEYS.cached.key, null][i % 3];
      last = await call(key ? '/v1/mosques/osm:way/1001' : '/v1/health', { key, headers: { 'CF-Connecting-IP': '203.0.113.9' } });
      statuses.push(last.status);
    }
    expect(statuses.slice(0, 60).every((s) => s === 200)).toBe(true);
    const body = await expectProblem(last!, 429);
    expect(body.detail).toBe('More than 60 requests a minute from your network address. Try again in a minute.');
    expect(last!.headers.get('Retry-After')).toBe('60');
    // Another address is unaffected.
    expect((await call('/v1/health', { key: null })).status).toBe(200);
  });
});

describe('nearby', () => {
  it('finds mosques within the radius, closest first, never Google or blocked rows', async () => {
    const res = await call('/v1/mosques/nearby?lat=51.5072&lng=-0.1276');
    expect(res.headers.get('Content-Type')).toMatch(/^application\/json/);
    const body = (await res.json()) as Nearby;
    expect(body.query).toEqual({ lat: 51.5072, lng: -0.1276, radius: 3000, limit: 20, kind: null });
    expect(body.mosques.map((m) => m.id)).toEqual(['osm:way/1001', 'osm:node/1004', 'overture:00000000-0000-4000-8000-000000000002']);
    expect(body.mosques.map((m) => m.distance_m)).toEqual([500, 1000, 2500].map((d) => expect.closeTo(d, -1)));
    expect(body.attribution.map((a) => a.source)).toEqual(['osm', 'overture']);
    expect(body.attribution[0]).toEqual({ source: 'osm', text: '© OpenStreetMap contributors', licence: 'ODbL 1.0', licence_url: 'https://opendatacommons.org/licenses/odbl/1-0/' });
    expect(body.photos).toMatch(/credit/);
  });

  it('shows the first photo with its credit, and never a Google photo', async () => {
    const body = (await (await call('/v1/mosques/nearby?lat=51.5072&lng=-0.1276')).json()) as Nearby;
    expect(body.mosques[0].photo).toEqual({
      url: 'https://photos.ratilquran.com/mosques/osm-way-1001/1.webp',
      width: 800,
      height: 600,
      author: 'Author osm-way-1001',
      licence: 'CC BY-SA 4.0',
      licence_url: 'https://creativecommons.org/licenses/by-sa/4.0',
      source_page: 'https://commons.wikimedia.org/wiki/File:osm-way-1001.jpg',
    });
    expect(body.mosques[2].photo).toBeNull();
  });

  it('never serves Google or blocked rows at any radius', async () => {
    for (const radius of [200, 3000, 15000]) {
      const found = await ids(`/v1/mosques/nearby?lat=51.5081&lng=-0.1276&radius=${radius}&limit=50`);
      for (const id of NEVER) expect(found).not.toContain(id);
    }
    const all = await ids('/v1/mosques/nearby?lat=51.5072&lng=-0.1276&radius=15000&limit=50');
    expect(all).toContain('wikidata:Q1003');
    expect(all).toHaveLength(4);
  });

  it('keeps the edge cache free of Google and blocked rows', async () => {
    await call('/v1/mosques/nearby?lat=51.5081&lng=-0.1276&radius=200');
    const { cells } = cover(51.5081, -0.1276, 200);
    let cached: { place_id: string }[] | null = null;
    for (let i = 0; i < 50 && !cached; i++) {
      const hit = await caches.default.match(`${ORIGIN}/__cache/cells/v2/${cells[0]}`);
      if (hit) cached = await hit.json();
      else await new Promise((r) => setTimeout(r, 20));
    }
    expect(cached).not.toBeNull();
    for (const row of cached!) expect(NEVER).not.toContain(row.place_id);
  });

  it('filters by kind and stops at the limit', async () => {
    expect(await ids('/v1/mosques/nearby?lat=51.5072&lng=-0.1276&kind=prayer_room')).toEqual(['osm:node/1004']);
    expect(await ids('/v1/mosques/nearby?lat=51.5072&lng=-0.1276&kind=mosque')).not.toContain('osm:node/1004');
    expect(await ids('/v1/mosques/nearby?lat=51.5072&lng=-0.1276&limit=1')).toEqual(['osm:way/1001']);
  });

  it('finds mosques across the edges and corner of a square', async () => {
    // The point sits just inside the north-east corner of square gcqds; each mosque is in a neighbour.
    expect(encode(52.5145, -1.8897, 5)).toBe('gcqds');
    for (const radius of [100, 1000, 3000]) {
      expect(await ids(`/v1/mosques/nearby?lat=52.5145&lng=-1.8897&radius=${radius}`)).toEqual(['osm:node/2001', 'osm:node/2003', 'osm:node/2002']);
    }
  });

  it('is exact far north (Tromsø, 15 km)', async () => {
    const body = (await (await call('/v1/mosques/nearby?lat=69.654139&lng=18.959889&radius=15000')).json()) as Nearby;
    expect(body.mosques.map((m) => m.id)).toEqual(['wikidata:Q111491238', 'osm:node/3002']);
    expect(body.mosques[1].distance_m).toBeCloseTo(10000, -2);
    expect(await ids('/v1/mosques/nearby?lat=69.654139&lng=18.959889&radius=9000')).toEqual(['wikidata:Q111491238']);
  });

  it('finds mosques across 180°', async () => {
    for (const lng of ['179.999', '180', '-180', '-179.999'])
      expect((await ids(`/v1/mosques/nearby?lat=-16.5&lng=${lng}`)).sort()).toEqual(['osm:node/4001', 'osm:node/4002']);
  });

  it('finds a mosque on the far side of the pole', async () => {
    const body = (await (await call('/v1/mosques/nearby?lat=89.995&lng=-135&radius=2000')).json()) as Nearby;
    expect(body.mosques.map((m) => [m.id, m.distance_m])).toEqual([['osm:node/5001', expect.closeTo(1112, -1)]]);
  });

  it('says which parameter is wrong', async () => {
    const cases: [string, string][] = [
      ['lng=0', 'lat'],
      ['lat=abc&lng=0', 'lat'],
      ['lat=91&lng=0', 'lat'],
      ['lat=0x10&lng=0', 'lat'],
      ['lat=51', 'lng'],
      ['lat=51&lng=-181', 'lng'],
      ['lat=51&lng=0&radius=0', 'radius'],
      ['lat=51&lng=0&radius=15001', 'radius'],
      ['lat=51&lng=0&limit=0', 'limit'],
      ['lat=51&lng=0&limit=51', 'limit'],
      ['lat=51&lng=0&limit=2.5', 'limit'],
      ['lat=51&lng=0&kind=church', 'kind'],
    ];
    for (const [query, param] of cases) await expectProblem(await call(`/v1/mosques/nearby?${query}`), 400, param);
    expect((await call('/v1/mosques/nearby?lat=51&lng=0&radius=15000&limit=50')).status).toBe(200);
  });
});

describe('one mosque', () => {
  it('finds a mosque by id, as is or URL-encoded', async () => {
    for (const path of ['osm:way/1001', 'osm%3Away%2F1001', encodeURIComponent('osm:way/1001')]) {
      const res = await call(`/v1/mosques/${path}`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { mosque: Mosque & { location: unknown }; attribution: { source: string }[]; photos: string };
      expect(body.mosque).toMatchObject({ id: 'osm:way/1001', name: 'Near Mosque', kind: 'mosque', location: { lat: 51.511697, lng: -0.1276 }, country: 'GB', source: 'osm' });
      expect(body.mosque).not.toHaveProperty('distance_m');
      expect(body.attribution.map((a) => a.source)).toEqual(['osm']);
      expect(res.headers.get('X-RateLimit-Limit')).toBe('5000');
    }
    const overture = (await (await call('/v1/mosques/overture:00000000-0000-4000-8000-000000000002')).json()) as { attribution: { text: string }[] };
    expect(overture.attribution[0].text).toBe('© Overture Maps Foundation');
  });

  it('has no Google, blocked, unknown or malformed ids', async () => {
    for (const id of [...NEVER, 'osm:node/999999', 'wikidata:Q999999', '%E0%A4%A', 'nearby2'])
      await expectProblem(await call(`/v1/mosques/${encodeURIComponent(id)}`), 404);
    await expectProblem(await call('/v1/mosques/%E0%A4%A'), 404);
  });
});

describe('admin panel rows', () => {
  // Somewhere with no other test mosques: Haripur, Pakistan.
  const at = { lat: 33.97729, lng: 72.90751 };
  const add = (id: string, name: string, source: string, hidden: number | null) =>
    env.MOSQUES_DB.prepare(
      `INSERT INTO mosques (place_id, name, lat, lng, kind, cell, country, fetched_at, source, hidden_at) VALUES (?, ?, ?, ?, 'mosque', ?, 'PK', 0, ?, ?)`,
    ).bind(id, name, at.lat, at.lng, encode(at.lat, at.lng), source, hidden).run();

  it('serves community mosques with their credit, and never hidden ones', async () => {
    await add('community:00000000-0000-4000-8000-0000000000c1', 'Masjid e Sultan', 'community', null);
    await add('osm:node/777001', 'Hidden Masjid', 'osm', Date.now());
    const body = (await (await call(`/v1/mosques/nearby?lat=${at.lat}&lng=${at.lng}&radius=500`)).json()) as Nearby;
    expect(body.mosques.map((m) => m.id)).toEqual(['community:00000000-0000-4000-8000-0000000000c1']);
    expect(body.attribution).toEqual([
      { source: 'community', text: 'Rattil Quran community', licence: 'CC BY-SA 4.0', licence_url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    ]);
    expect((await call('/v1/mosques/community:00000000-0000-4000-8000-0000000000c1')).status).toBe(200);
    await expectProblem(await call('/v1/mosques/osm:node/777001'), 404);
  });
});

describe('failures', () => {
  it('answers 500 as a problem without saying what went wrong inside', async () => {
    const broken = { ...env, MOSQUES_DB: { prepare: () => { throw new Error('D1 secret internals'); } } } as unknown as Env;
    const ctx = createExecutionContext();
    const request = new Request<unknown, IncomingRequestCfProperties>(`${ORIGIN}/v1/mosques/osm:way/1001`, { headers: { Authorization: `Bearer ${KEYS.general.key}`, 'CF-Connecting-IP': '192.0.2.1' } });
    const res = await worker.fetch(request, broken, ctx);
    await waitOnExecutionContext(ctx);
    const body = await expectProblem(res, 500);
    expect(JSON.stringify(body)).not.toMatch(/D1|internals/);
  });
});
