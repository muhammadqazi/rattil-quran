// One counter per developer account (named by the user's id): requests each UTC day for each of the
// account's keys, exactly. The account's day limit is shared by all its keys. Keeps 30 days of counts
// for the Usage page.
import { DurableObject } from 'cloudflare:workers';

/** Days of counts kept, today included. */
export const KEEP_DAYS = 30;
const DAY = 86_400_000;

export const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export type Hit = {
  allowed: boolean;
  /** The account's day limit, what the account has left today and when the day ends (seconds since 1970, UTC midnight). */
  limit: number;
  remaining: number;
  reset: number;
  /** Seconds until a refused request may be tried again (0 when allowed). */
  retryAfter: number;
  /** The first request of the UTC day with this key, so the key's last_used_on should be written. */
  firstOfDay: boolean;
  /** The account's first refused request of the UTC day, so the abuse guard should hear of it (once a day). */
  firstRefusal: boolean;
};

export type Day = { day: string; count: number };

export type Usage = {
  /** Each asked-for key's requests on each day, oldest first, 0 for days without any. */
  keys: Record<string, Day[]>;
  /** The whole account's requests on each day (every key, including ones not asked for). */
  total: Day[];
};

export class AccountCounter extends DurableObject<Env> {
  private sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.init();
  }

  /** The tables; again after forget(), since deleteAll() drops them. */
  private init() {
    this.sql.exec('CREATE TABLE IF NOT EXISTS counts (day TEXT NOT NULL, key_id TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (day, key_id))');
    // The UTC days on which the account was refused at least once (so each is reported once).
    this.sql.exec('CREATE TABLE IF NOT EXISTS refusals (day TEXT PRIMARY KEY)');
  }

  /** Counts one request with `keyId` if the account's day total is under `dayLimit`; refused requests are not counted. */
  hit(keyId: string, dayLimit: number, now = Date.now()): Hit {
    const day = utcDay(now);
    const dayEnd = Math.floor(now / DAY) * DAY + DAY;
    const row = this.sql
      .exec<{ total: number; mine: number }>('SELECT COALESCE(SUM(count), 0) AS total, COALESCE(SUM(CASE WHEN key_id = ? THEN count END), 0) AS mine FROM counts WHERE day = ?', keyId, day)
      .one();
    const { total, mine } = row;
    const reset = dayEnd / 1000;
    if (total >= dayLimit) {
      const insert = this.sql.exec('INSERT OR IGNORE INTO refusals (day) VALUES (?)', day);
      insert.toArray();
      const firstRefusal = insert.rowsWritten > 0;
      return { allowed: false, limit: dayLimit, remaining: 0, reset, retryAfter: Math.max(1, Math.ceil((dayEnd - now) / 1000)), firstOfDay: false, firstRefusal };
    }

    this.sql.exec('INSERT INTO counts (day, key_id, count) VALUES (?, ?, 1) ON CONFLICT (day, key_id) DO UPDATE SET count = count + 1', day, keyId);
    if (total === 0) {
      const old = utcDay(now - KEEP_DAYS * DAY);
      this.sql.exec('DELETE FROM counts WHERE day <= ?', old);
      this.sql.exec('DELETE FROM refusals WHERE day <= ?', old);
    }
    return { allowed: true, limit: dayLimit, remaining: dayLimit - total - 1, reset, retryAfter: 0, firstOfDay: mine === 0, firstRefusal: false };
  }

  /** The limit headers as they stand, without counting anything (for answers that aren't counted: 400, 404). */
  peek(dayLimit: number, now = Date.now()): Pick<Hit, 'limit' | 'remaining' | 'reset'> {
    const total = this.sql.exec<{ total: number }>('SELECT COALESCE(SUM(count), 0) AS total FROM counts WHERE day = ?', utcDay(now)).one().total;
    return { limit: dayLimit, remaining: Math.max(0, dayLimit - total), reset: (Math.floor(now / DAY) * DAY + DAY) / 1000 };
  }

  /** Requests on each of the last `days` UTC days, oldest first, with 0 for days without any. */
  usage(keyIds: string[], days: number, now = Date.now()): Usage {
    days = Math.min(KEEP_DAYS, Math.max(1, Math.floor(days) || 1));
    const dayList: string[] = [];
    for (let i = days - 1; i >= 0; i--) dayList.push(utcDay(now - i * DAY));
    const rows = this.sql.exec<{ day: string; key_id: string; count: number }>('SELECT day, key_id, count FROM counts WHERE day >= ?', dayList[0]).toArray();
    const byKey = new Map<string, number>();
    const byDay = new Map<string, number>();
    for (const r of rows) {
      byKey.set(`${r.key_id} ${r.day}`, r.count);
      byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.count);
    }
    const keys: Record<string, Day[]> = {};
    for (const id of keyIds) keys[id] = dayList.map((day) => ({ day, count: byKey.get(`${id} ${day}`) ?? 0 }));
    return { keys, total: dayList.map((day) => ({ day, count: byDay.get(day) ?? 0 })) };
  }

  /** Deletes every count this account has (it was deleted). */
  async forget(): Promise<void> {
    await this.ctx.storage.deleteAll();
    this.init();
  }
}
