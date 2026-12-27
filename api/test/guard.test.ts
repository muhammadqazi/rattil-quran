import { createScheduledController } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import worker from '../src/index';
import { CHURN_REASON } from '../src/guard';
import { addAccount, addKey } from './accounts';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
// Each test has its own stretch of time, far from the clock, so their windows never overlap.
const at = (year: number, hours = 0) => Date.UTC(year, 0, 10, 12, 17) + hours * HOUR;

type Sent = { to: string; from: string; subject: string; text: string };

/** Runs the hourly job at `time`, with an EMAIL that records what it is asked to send. */
async function run(time: number, { email = true } = {}) {
  const sent: Sent[] = [];
  const testEnv = { ...env, ...(email ? { ALERT_TO: 'alerts@example.test', EMAIL: { send: async (m: Sent) => (sent.push(m), { messageId: 'm' }) } } : { EMAIL: undefined, ALERT_TO: undefined }) } as unknown as Env;
  await worker.scheduled(createScheduledController({ scheduledTime: time, cron: '17 * * * *' }), testEnv);
  return sent;
}

const events = async (kind: string, since: number, userId?: string) =>
  (
    await env.DEV_DB.prepare('SELECT kind, user_id, detail, created_at FROM abuse_event WHERE kind = ? AND created_at >= ? AND (? IS NULL OR user_id = ?) ORDER BY created_at')
      .bind(kind, since, userId ?? null, userId ?? null)
      .all<{ kind: string; user_id: string | null; detail: string | null; created_at: number }>()
  ).results;

const userRow = (id: string) =>
  env.DEV_DB.prepare('SELECT suspended_until, suspend_reason, banned, day_limit FROM "user" WHERE id = ?')
    .bind(id)
    .first<{ suspended_until: number | null; suspend_reason: string | null; banned: number; day_limit: number }>();

describe('abuse guard', () => {
  it('suspends an account that made more than 6 keys in 24 hours, for 7 days, once', async () => {
    const T = at(2031);
    await addAccount({ id: 'g_churn', createdAt: T - 30 * DAY });
    await addAccount({ id: 'g_six', createdAt: T - 30 * DAY });
    await addAccount({ id: 'g_spread', createdAt: T - 30 * DAY });
    // 7 keys in the last 24 hours, most revoked again straight away.
    let liveKey = '';
    for (let i = 0; i < 7; i++) liveKey = await addKey('g_churn', T - 20 * HOUR + i * 60_000, i < 6 ? T - 20 * HOUR + i * 60_000 + 1000 : null);
    for (let i = 0; i < 6; i++) await addKey('g_six', T - HOUR + i * 60_000); // exactly 6: allowed
    for (let i = 0; i < 7; i++) await addKey('g_spread', T - (i < 3 ? 30 : 2) * HOUR); // only 4 inside the 24 hours

    const sent = await run(T);
    expect(await userRow('g_churn')).toMatchObject({ suspended_until: T + 7 * DAY, suspend_reason: CHURN_REASON, banned: 0 });
    expect((await userRow('g_six'))!.suspended_until).toBeNull();
    expect((await userRow('g_spread'))!.suspended_until).toBeNull();
    const suspended = await events('suspended', T, 'g_churn');
    expect(suspended).toHaveLength(1);
    expect(JSON.parse(suspended[0].detail!)).toEqual({ reason: CHURN_REASON, until: T + 7 * DAY, keys_created_24h: 7 });

    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: 'alerts@example.test', from: 'noreply@ratilquran.com', subject: 'Rattil API guard: 1 account suspended' });
    expect(sent[0].text).toContain('g_churn (g_churn@example.test): 7 keys created in the last 24 hours.');
    expect(sent[0].text).toContain('until 2031-01-17 12:17 UTC');
    expect(sent[0].text).not.toContain('g_six');
    expect(await events('email', T)).toMatchObject([{ detail: 'sent: Rattil API guard: 1 account suspended' }]);

    // The API refuses its keys while the suspension lasts.
    const res = await exports.default.fetch(new Request('https://api.ratilquran.com/v1/mosques/osm:way/1001', { headers: { Authorization: `Bearer ${liveKey}`, 'CF-Connecting-IP': '192.0.2.50' } }));
    expect(res.status).toBe(401);

    // An hour later: already suspended, so no second suspension and no second email.
    expect(await run(T + HOUR)).toEqual([]);
    expect(await events('suspended', T, 'g_churn')).toHaveLength(1);

    // Lifted by hand within 24 hours of the suspension: the guard leaves it lifted.
    await env.DEV_DB.prepare('UPDATE "user" SET suspended_until = NULL, suspend_reason = NULL WHERE id = ?').bind('g_churn').run();
    expect(await run(T + 2 * HOUR)).toEqual([]);
    expect((await userRow('g_churn'))!.suspended_until).toBeNull();
  });

  it('lifts suspensions that have ended, and only those, without an email', async () => {
    const T = at(2032);
    await addAccount({ id: 'g_lift', createdAt: T - 30 * DAY, suspendedUntil: T - 1000, suspendReason: CHURN_REASON });
    await addAccount({ id: 'g_still', createdAt: T - 30 * DAY, suspendedUntil: T + HOUR, suspendReason: CHURN_REASON });
    expect(await run(T)).toEqual([]);
    expect(await userRow('g_lift')).toMatchObject({ suspended_until: null, suspend_reason: null });
    expect(await userRow('g_still')).toMatchObject({ suspended_until: T + HOUR, suspend_reason: CHURN_REASON });
    expect(await events('lifted', T)).toMatchObject([{ user_id: 'g_lift' }]);
    // Once lifted, it stays lifted; the next run records nothing more.
    await run(T + HOUR / 2);
    expect(await events('lifted', T, 'g_lift')).toHaveLength(1);
    await run(T + 2 * HOUR);
    expect(await events('lifted', T, 'g_still')).toHaveLength(1);
  });

  it('alerts on more than 30 new accounts in an hour, at most once a day, and does nothing else', async () => {
    const T = at(2033);
    for (let i = 0; i < 30; i++) await addAccount({ id: `g_wave_a${i}`, createdAt: T - 50 * 60_000 + i * 1000 });
    expect(await run(T)).toEqual([]); // 30 is not more than 30
    await addAccount({ id: 'g_wave_a30', createdAt: T + 60_000 });
    const sent = await run(T + 5 * 60_000);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe('Rattil API guard: sign-up wave');
    expect(sent[0].text).toContain('31 new accounts in the last hour');
    expect(sent[0].text).toContain('Nothing was done automatically.');
    expect((await events('signup_wave', T)).map((e) => JSON.parse(e.detail!))).toEqual([{ new_accounts_1h: 31 }]);
    expect((await userRow('g_wave_a0'))!.suspended_until).toBeNull();

    // Another wave within 24 hours: recorded once only, no second email.
    for (let i = 0; i < 31; i++) await addAccount({ id: `g_wave_b${i}`, createdAt: T + 10 * HOUR + i * 1000 });
    expect(await run(T + 10.5 * HOUR)).toEqual([]);
    expect(await events('signup_wave', T)).toHaveLength(1);
    // A day after the first alert, a new wave is told again.
    for (let i = 0; i < 31; i++) await addAccount({ id: `g_wave_c${i}`, createdAt: T + 25 * HOUR + i * 1000 });
    expect(await run(T + 25.5 * HOUR)).toHaveLength(1);
    expect(await events('signup_wave', T)).toHaveLength(2);
  });

  it('lists accounts refused at their day limit on 3 or more of the last 7 days, without changing them', async () => {
    const T = at(2034);
    await addAccount({ id: 'g_busy', createdAt: T - 60 * DAY, dayLimit: 5000 });
    await addAccount({ id: 'g_twice', createdAt: T - 60 * DAY });
    const dayLimit = (userId: string, ms: number) =>
      env.DEV_DB.prepare('INSERT INTO abuse_event (id, kind, user_id, detail, created_at) VALUES (?, ?, ?, ?, ?)')
        .bind(crypto.randomUUID(), 'day_limit', userId, '{}', ms)
        .run();
    for (const d of [1, 3, 5]) await dayLimit('g_busy', T - d * DAY);
    await dayLimit('g_busy', T - 9 * DAY); // older than 7 days
    for (const d of [1, 2]) await dayLimit('g_twice', T - d * DAY);
    await dayLimit('g_twice', T - 8 * DAY);

    const sent = await run(T);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe('Rattil API guard: accounts at their day limit');
    expect(sent[0].text).toContain('g_busy (g_busy@example.test): 3 days, limit 5,000 a day.');
    expect(sent[0].text).not.toContain('g_twice');
    expect(await userRow('g_busy')).toMatchObject({ day_limit: 5000, suspended_until: null });
    expect(await events('limit_pressure', T)).toMatchObject([{ user_id: 'g_busy' }]);
    // The same account isn't listed again for 24 hours.
    expect(await run(T + HOUR)).toEqual([]);
    expect(await run(T + 25 * HOUR)).toHaveLength(1);
  });

  it('alerts on more than 50 website form entries in an hour', async () => {
    const T = at(2035);
    const add = async (table: string, count: number, ms: number) => {
      for (let i = 0; i < count; i++) {
        const id = crypto.randomUUID();
        if (table === 'mosque_submissions')
          await env.MOSQUES_DB.prepare("INSERT INTO mosque_submissions (id, name, kind, lat, lng, created_at) VALUES (?, 'x', 'mosque', 0, 0, ?)").bind(id, ms).run();
        else if (table === 'reports') await env.MOSQUES_DB.prepare("INSERT INTO reports (id, topic, message, created_at) VALUES (?, 'other', 'x', ?)").bind(id, ms).run();
        else await env.MOSQUES_DB.prepare("INSERT INTO messages (id, name, email, subject, message, created_at) VALUES (?, 'x', 'x@example.test', 'general', 'x', ?)").bind(id, ms).run();
      }
    };
    await add('mosque_submissions', 40, T - 10 * 60_000);
    await add('reports', 8, T - 20 * 60_000);
    await add('messages', 2, T - 30 * 60_000);
    await add('messages', 20, T - 2 * HOUR); // outside the hour
    expect(await run(T)).toEqual([]); // 50 is not more than 50
    await add('reports', 1, T + 60_000);
    const sent = await run(T + 2 * 60_000);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe('Rattil API guard: form flood');
    expect(sent[0].text).toContain('51 website form entries in the last hour (mosque submissions 40, reports 9, messages 2');
    expect(await run(T + 3 * 60_000)).toEqual([]);
  });

  it('still acts and records without EMAIL or ALERT_TO, and says it skipped the email', async () => {
    const T = at(2036);
    await addAccount({ id: 'g_quiet', createdAt: T - 30 * DAY });
    for (let i = 0; i < 8; i++) await addKey('g_quiet', T - HOUR + i * 1000, T - HOUR + i * 1000 + 500);
    await run(T, { email: false });
    expect(await userRow('g_quiet')).toMatchObject({ suspended_until: T + 7 * DAY, suspend_reason: CHURN_REASON });
    expect(await events('suspended', T, 'g_quiet')).toHaveLength(1);
    expect(await events('email', T)).toMatchObject([{ detail: 'skipped: no EMAIL binding or ALERT_TO' }]);
  });

  it('forgets events after 90 days', async () => {
    const T = at(2037);
    await env.DEV_DB.prepare("INSERT INTO abuse_event (id, kind, user_id, detail, created_at) VALUES ('evt_old', 'day_limit', 'x', NULL, ?), ('evt_new', 'day_limit', 'x', NULL, ?)")
      .bind(T - 91 * DAY, T - 89 * DAY)
      .run();
    await run(T);
    const ids = (await env.DEV_DB.prepare("SELECT id FROM abuse_event WHERE id IN ('evt_old', 'evt_new')").all<{ id: string }>()).results.map((r) => r.id);
    expect(ids).toEqual(['evt_new']);
  });
});
