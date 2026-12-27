import { createExecutionContext, runInDurableObject } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { Internal } from '../src/index';

const counter = (userId: string) => env.ACCOUNT_COUNTER.get(env.ACCOUNT_COUNTER.idFromName(userId));
const T = Date.UTC(2026, 9, 20, 12, 0, 30); // 12:00:30 UTC
const MIDNIGHT = Date.UTC(2026, 9, 21) / 1000;
const DAY = 86_400_000;

describe('AccountCounter', () => {
  it("shares the account's day limit across its keys, then refuses until midnight UTC", async () => {
    const c = counter('user_day_test');
    expect(await c.hit('key_a', 3, T)).toMatchObject({ allowed: true, limit: 3, remaining: 2, reset: MIDNIGHT, firstOfDay: true });
    expect(await c.hit('key_b', 3, T + 1000)).toMatchObject({ allowed: true, remaining: 1, firstOfDay: true });
    expect(await c.hit('key_a', 3, T + 2000)).toMatchObject({ allowed: true, remaining: 0, firstOfDay: false });
    for (const key of ['key_a', 'key_b', 'key_c']) {
      const refused = await c.hit(key, 3, T + 5 * 60_000);
      // Only the first refusal of the day is reported to the abuse guard.
      expect(refused).toMatchObject({ allowed: false, remaining: 0, reset: MIDNIGHT, firstOfDay: false, firstRefusal: key === 'key_a' });
      expect(refused.retryAfter).toBe(MIDNIGHT - (T + 5 * 60_000) / 1000);
    }
    // No minute limit: many in one second are fine under the day limit.
    const big = counter('user_burst_test');
    for (let i = 0; i < 100; i++) expect((await big.hit('key_a', 5000, T)).allowed).toBe(true);
    expect(await c.peek(3, T + 6 * 60_000)).toEqual({ limit: 3, remaining: 0, reset: MIDNIGHT });
    // A new UTC day starts the count again, and each key's first request is first of the day again.
    expect(await c.hit('key_b', 3, Date.UTC(2026, 9, 21, 0, 0, 1))).toMatchObject({ allowed: true, remaining: 2, firstOfDay: true });
    expect(await c.peek(3, Date.UTC(2026, 9, 21, 0, 0, 2))).toEqual({ limit: 3, remaining: 2, reset: MIDNIGHT + 86_400 });
    // ...and the first refusal of the new day is reported again.
    await c.hit('key_b', 3, Date.UTC(2026, 9, 21, 0, 0, 3));
    await c.hit('key_b', 3, Date.UTC(2026, 9, 21, 0, 0, 4));
    expect(await c.hit('key_a', 3, Date.UTC(2026, 9, 21, 0, 0, 5))).toMatchObject({ allowed: false, firstRefusal: true });
  });

  it('does not count refused requests, and gives usage per key and for the account, oldest first with empty days as 0', async () => {
    const c = counter('user_usage_test');
    await c.hit('key_a', 2, T - 2 * DAY);
    await c.hit('key_a', 2, T);
    await c.hit('key_b', 2, T);
    await c.hit('key_b', 2, T + 1000); // refused (the account's 2 for today are used)
    expect(await c.usage(['key_a', 'key_b', 'key_c'], 4, T)).toEqual({
      keys: {
        key_a: [
          { day: '2026-10-17', count: 0 },
          { day: '2026-10-18', count: 1 },
          { day: '2026-10-19', count: 0 },
          { day: '2026-10-20', count: 1 },
        ],
        key_b: [
          { day: '2026-10-17', count: 0 },
          { day: '2026-10-18', count: 0 },
          { day: '2026-10-19', count: 0 },
          { day: '2026-10-20', count: 1 },
        ],
        key_c: [
          { day: '2026-10-17', count: 0 },
          { day: '2026-10-18', count: 0 },
          { day: '2026-10-19', count: 0 },
          { day: '2026-10-20', count: 0 },
        ],
      },
      total: [
        { day: '2026-10-17', count: 0 },
        { day: '2026-10-18', count: 1 },
        { day: '2026-10-19', count: 0 },
        { day: '2026-10-20', count: 2 },
      ],
    });
  });

  it('keeps 30 days of counts', async () => {
    const c = counter('user_prune_test');
    await c.hit('key_a', 100, T - 40 * DAY);
    await c.hit('key_b', 100, T - 29 * DAY);
    await c.hit('key_a', 100, T);
    const days = await runInDurableObject(c, (_, state) => state.storage.sql.exec<{ day: string }>('SELECT DISTINCT day FROM counts ORDER BY day').toArray().map((r) => r.day));
    expect(days).toEqual(['2026-09-21', '2026-10-20']);
  });

  it('forgets everything, and counts again afterwards', async () => {
    const c = counter('user_forget_test');
    await c.hit('key_a', 100, T);
    await c.hit('key_b', 100, T);
    await c.forget();
    const { keys, total } = await c.usage(['key_a', 'key_b'], 1, T);
    expect(keys).toEqual({ key_a: [{ day: '2026-10-20', count: 0 }], key_b: [{ day: '2026-10-20', count: 0 }] });
    expect(total).toEqual([{ day: '2026-10-20', count: 0 }]);
    expect(await c.hit('key_a', 100, T)).toMatchObject({ allowed: true, remaining: 99, firstOfDay: true });
  });

  it('serves usage and forget to the developers site through Internal', async () => {
    const now = Date.now();
    await counter('user_internal').hit('key_internal_a', 100, now);
    await counter('user_internal').hit('key_internal_a', 100, now);
    await counter('user_internal').hit('key_internal_b', 100, now);
    await counter('user_other').hit('key_internal_c', 100, now);
    const internal = new Internal(createExecutionContext(), env);
    const usage = await internal.usage('user_internal', ['key_internal_a', 'key_internal_b', 'key_internal_c', 'key_internal_a'], 7);
    expect(Object.keys(usage)).toEqual(['key_internal_a', 'key_internal_b', 'key_internal_c']);
    expect(usage.key_internal_a).toHaveLength(7);
    const today = new Date(now).toISOString().slice(0, 10);
    expect(usage.key_internal_a.at(-1)).toEqual({ day: today, count: 2 });
    expect(usage.key_internal_b.at(-1)).toEqual({ day: today, count: 1 });
    // Another account's key reads as 0s under this account.
    expect(usage.key_internal_c.every((d) => d.count === 0)).toBe(true);
    expect((await internal.usage('user_internal', ['key_internal_a'], 90)).key_internal_a).toHaveLength(30);
    expect((await internal.usage('user_internal', ['key_internal_a'], 0)).key_internal_a).toHaveLength(1);
    expect(await internal.usage('user_internal', [], 7)).toEqual({});

    await internal.forget('user_internal');
    const after = await internal.usage('user_internal', ['key_internal_a', 'key_internal_b'], 7);
    expect([...after.key_internal_a, ...after.key_internal_b].every((d) => d.count === 0)).toBe(true);
    // Other accounts keep their counts.
    expect((await internal.usage('user_other', ['key_internal_c'], 1)).key_internal_c).toEqual([{ day: today, count: 1 }]);
  });
});
