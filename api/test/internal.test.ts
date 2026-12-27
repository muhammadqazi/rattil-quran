import { createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { Internal, type NearbyAnswer } from '../src/index';
import { addAccount, addKey } from './accounts';
import { KEYS } from './keys';

// Internal.nearby: what the website calls over its service binding. Visitors here use 192.0.2.x
// (TEST-NET-1), apart from the addresses the public tests use, since the minute limiter's counts last
// for the whole run.
let n = 100;
const visitor = () => `192.0.2.${++n}`;

async function rpc(key: string, query: Record<string, unknown>, who = visitor()): Promise<NearbyAnswer> {
  const ctx = createExecutionContext();
  const out = await new Internal(ctx, env).nearby(key, query, who);
  await waitOnExecutionContext(ctx);
  return out;
}

const get = (path: string, key: string) =>
  exports.default.fetch(new Request(`https://api.ratilquran.com${path}`, { headers: { Authorization: `Bearer ${key}`, 'CF-Connecting-IP': visitor() } }));

type Problem = { type: string; title: string; status: number; detail: string; param?: string };

describe('Internal.nearby', () => {
  it('answers exactly what GET /v1/mosques/nearby answers', async () => {
    const out = await rpc(KEYS.general.key, { lat: 51.5072, lng: -0.1276 });
    expect(out.status).toBe(200);
    const res = await get('/v1/mosques/nearby?lat=51.5072&lng=-0.1276', KEYS.general.key);
    expect(out.body).toEqual(await res.json());
    expect(out.body).toMatchObject({
      query: { lat: 51.5072, lng: -0.1276, radius: 3000, limit: 20, kind: null },
      mosques: [{ id: 'osm:way/1001' }, { id: 'osm:node/1004' }, { id: 'overture:00000000-0000-4000-8000-000000000002' }],
      attribution: [{ text: '© OpenStreetMap contributors' }, { text: '© Overture Maps Foundation' }],
      photos: expect.stringMatching(/credit/),
    });
    expect(out.limits).toEqual({ limit: 5000, remaining: expect.any(Number), reset: Math.ceil(Date.now() / 86_400_000) * 86_400 });
  });

  it('takes numbers or strings, with the same radius, limit and kind rules', async () => {
    const out = await rpc(KEYS.general.key, { lat: '51.5072', lng: -0.1276, radius: 15000, limit: 50, kind: 'prayer_room' });
    expect(out.status).toBe(200);
    expect((out.body as { mosques: { id: string }[] }).mosques.map((m) => m.id)).toEqual(['osm:node/1004']);
  });

  it('takes a limit up to 300 for the website, counted as one request, while the public route stays at 50', async () => {
    await addAccount({ id: 'user_rpc_limit', dayLimit: 10 });
    const key = await addKey('user_rpc_limit');
    const out = await rpc(key, { lat: 51.5072, lng: -0.1276, radius: 15000, limit: 300 });
    expect(out.status).toBe(200);
    expect(out.body).toMatchObject({ query: { limit: 300 } });
    expect((out.body as { mosques: unknown[] }).mosques).toHaveLength(4);
    expect(out.limits).toMatchObject({ limit: 10, remaining: 9 });
    const over = await rpc(key, { lat: 51.5, lng: 0, limit: 301 });
    expect(over.status).toBe(400);
    expect(over.body).toMatchObject({ param: 'limit', detail: 'limit must be a whole number from 1 to 300.' });
    const pub = await get('/v1/mosques/nearby?lat=51.5&lng=0&limit=51', key);
    expect(pub.status).toBe(400);
    expect(((await pub.json()) as Problem).detail).toBe('limit must be a whole number from 1 to 50.');
    expect(over.limits).toMatchObject({ remaining: 9 });
  });

  it('refuses bad parameters with the public problem shape, without counting them', async () => {
    await addAccount({ id: 'user_rpc_uncounted', dayLimit: 5 });
    const key = await addKey('user_rpc_uncounted');
    const cases: [Record<string, unknown>, string][] = [
      [{ lng: 0 }, 'lat'],
      [{ lat: 91, lng: 0 }, 'lat'],
      [{ lat: 'abc', lng: 0 }, 'lat'],
      [{ lat: Number.NaN, lng: 0 }, 'lat'],
      [{ lat: Number.POSITIVE_INFINITY, lng: 0 }, 'lat'],
      [{ lat: true, lng: 0 }, 'lat'],
      [{ lat: 51 }, 'lng'],
      [{ lat: 51, lng: '0x10' }, 'lng'],
      [{ lat: 51, lng: 0, radius: 0 }, 'radius'],
      [{ lat: 51, lng: 0, radius: 15001 }, 'radius'],
      [{ lat: 51, lng: 0, limit: 2.5 }, 'limit'],
      [{ lat: 51, lng: 0, limit: 301 }, 'limit'],
      [{ lat: 51, lng: 0, kind: 'church' }, 'kind'],
      [{ lat: 51, lng: 0, kind: 1 }, 'kind'],
    ];
    for (const [query, param] of cases) {
      const out = await rpc(key, query);
      expect(out.status, JSON.stringify(query)).toBe(400);
      expect(out.body).toMatchObject({ status: 400, param, type: 'https://developers.ratilquran.com/docs/errors#bad-request' });
      expect(out.limits).toMatchObject({ limit: 5, remaining: 5 });
    }
    // The same answer as the public route gives for the same mistake.
    const pub = await get('/v1/mosques/nearby?lat=91&lng=0', key);
    expect((await rpc(key, { lat: 91, lng: 0 })).body).toEqual(await pub.json());
    expect((await rpc(key, { lat: 51.5, lng: 0 })).limits).toMatchObject({ remaining: 4 });
  });

  it('refuses a missing, wrong, revoked or banned key with a 401', async () => {
    for (const key of ['', 'not-a-key', 'rtl_live_' + 'x'.repeat(32), KEYS.revoked.key, KEYS.banned.key, undefined as unknown as string]) {
      const out = await rpc(key, { lat: 51.5, lng: 0 });
      expect(out.status).toBe(401);
      expect((out.body as Problem).type).toBe('https://developers.ratilquran.com/docs/errors#unauthorized');
      expect(out.limits).toBeUndefined();
    }
  });

  it('needs the visitor, and refuses one that is not an address', async () => {
    for (const who of ['', '   ', 'x'.repeat(65), 42 as unknown as string]) {
      const out = await rpc(KEYS.general.key, { lat: 51.5, lng: 0 }, who);
      expect(out.status).toBe(400);
      expect((out.body as Problem).param).toBe('visitor');
    }
  });

  it("limits each visitor to 60 a minute, whatever the website's key", async () => {
    const who = '2001:db8::1';
    const statuses: number[] = [];
    let last: NearbyAnswer | undefined;
    for (let i = 0; i < 61; i++) {
      last = await rpc(KEYS.general.key, { lat: 51.5, lng: 0 }, who);
      statuses.push(last.status);
    }
    expect(statuses.slice(0, 60).every((s) => s === 200)).toBe(true);
    expect(last!.status).toBe(429);
    expect((last!.body as Problem).detail).toBe('More than 60 requests a minute from your network address. Try again in a minute.');
    expect(last!.retryAfter).toBe(60);
    // Another visitor is unaffected, and so is the same person calling the API directly from another address.
    expect((await rpc(KEYS.general.key, { lat: 51.5, lng: 0 })).status).toBe(200);
  });

  it("counts on the account's day limit together with the public route", async () => {
    await addAccount({ id: 'user_rpc_shared', dayLimit: 4 });
    const a = await addKey('user_rpc_shared');
    const b = await addKey('user_rpc_shared');
    const remaining: number[] = [];
    remaining.push((await rpc(a, { lat: 51.5, lng: 0 })).limits!.remaining);
    remaining.push(Number((await get('/v1/mosques/nearby?lat=51.5&lng=0', b)).headers.get('X-RateLimit-Remaining')));
    remaining.push((await rpc(b, { lat: 51.5, lng: 0 })).limits!.remaining);
    remaining.push(Number((await get('/v1/mosques/osm:way/1001', a)).headers.get('X-RateLimit-Remaining')));
    expect(remaining).toEqual([3, 2, 1, 0]);

    const refused = await rpc(a, { lat: 51.5, lng: 0 });
    expect(refused.status).toBe(429);
    expect(refused.limits).toMatchObject({ limit: 4, remaining: 0 });
    expect(refused.retryAfter).toBeGreaterThan(0);
    const pub = await get('/v1/mosques/nearby?lat=51.5&lng=0', b);
    expect(pub.status).toBe(429);
    expect(refused.body).toEqual(await pub.json());

    // The Usage page sees the website's requests under the key that made them.
    const { results } = await env.DEV_DB.prepare('SELECT id FROM api_key WHERE user_id = ? ORDER BY id').bind('user_rpc_shared').all<{ id: string }>();
    const [idA, idB] = results.map((r) => r.id);
    const usage = await new Internal(createExecutionContext(), env).usage('user_rpc_shared', [idA, idB], 1);
    const today = new Date().toISOString().slice(0, 10);
    expect(usage).toEqual({ [idA]: [{ day: today, count: 2 }], [idB]: [{ day: today, count: 2 }] });
  });

  it('answers 500 as a problem, without what went wrong inside', async () => {
    const broken = { ...env, MOSQUES_DB: { prepare: () => ({ bind: () => ({}) }), batch: () => { throw new Error('D1 secret internals'); } } } as unknown as Env;
    const ctx = createExecutionContext();
    const out = await new Internal(ctx, broken).nearby(KEYS.general.key, { lat: 10.123, lng: 20.456 }, visitor());
    await waitOnExecutionContext(ctx);
    expect(out.status).toBe(500);
    expect(out.body).toMatchObject({ status: 500, type: 'https://developers.ratilquran.com/docs/errors#server-error' });
    expect(JSON.stringify(out.body)).not.toMatch(/D1|internals/);
  });
});
