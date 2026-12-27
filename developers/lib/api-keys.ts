import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';

import { getDb, schema } from '@/db';

import { MAX_ACTIVE_KEYS, MAX_KEYS_PER_DAY, generateKey, standing, type Standing } from './keys';

const DAY_MS = 86_400_000;

export type KeyRow = {
  id: string;
  name: string;
  prefix: string;
  createdAt: number;
  lastUsedOn: string | null;
  revokedAt: number | null;
};

/** A user's keys, active ones first, newest first. Every query here is limited to that user. */
export async function listKeys(userId: string): Promise<KeyRow[]> {
  const db = await getDb();
  const k = schema.apiKey;
  return db
    .select({ id: k.id, name: k.name, prefix: k.prefix, createdAt: k.createdAt, lastUsedOn: k.lastUsedOn, revokedAt: k.revokedAt })
    .from(k)
    .where(eq(k.userId, userId))
    .orderBy(sql`${k.revokedAt} IS NOT NULL`, desc(k.createdAt));
}

export type CreateResult =
  | { ok: true; key: string; prefix: string; name: string }
  | { ok: false; reason: 'limit' | 'daily' | 'banned' | 'suspended' };

/**
 * A new key for the user, unless they are banned or suspended, already have 3 active keys, or have
 * created 6 in the last 24 hours (revoked ones included). One statement, so two clicks at once can't get past
 * either cap.
 */
export async function createKey(userId: string, name: string): Promise<CreateResult> {
  const db = await getDb();
  const k = await generateKey();
  const now = Date.now();
  const result = await db.run(sql`
    INSERT INTO api_key (id, user_id, name, prefix, hash, created_at)
    SELECT ${k.id}, ${userId}, ${name}, ${k.prefix}, ${k.hash}, ${now}
    WHERE EXISTS (SELECT 1 FROM "user" WHERE id = ${userId} AND banned = 0 AND (suspended_until IS NULL OR suspended_until < ${now}))
      AND (SELECT COUNT(*) FROM api_key WHERE user_id = ${userId} AND revoked_at IS NULL) < ${MAX_ACTIVE_KEYS}
      AND (SELECT COUNT(*) FROM api_key WHERE user_id = ${userId} AND created_at > ${now - DAY_MS}) < ${MAX_KEYS_PER_DAY}`);
  if (result.meta.changes === 1) return { ok: true, key: k.key, prefix: k.prefix, name };
  // Which rule refused it, in the order the dashboard explains them.
  const status = await accountStatus(userId, now);
  if (status.standing) return { ok: false, reason: status.standing.kind };
  return { ok: false, reason: status.createdToday >= MAX_KEYS_PER_DAY ? 'daily' : 'limit' };
}

/** Revokes one of the user's own active keys. False if it isn't theirs or is already revoked. */
export async function revokeKey(userId: string, keyId: string): Promise<boolean> {
  const db = await getDb();
  const k = schema.apiKey;
  const result = await db
    .update(k)
    .set({ revokedAt: Date.now() })
    .where(and(eq(k.id, keyId), eq(k.userId, userId), isNull(k.revokedAt)));
  return result.meta.changes === 1;
}

export type AccountStatus = {
  /** Requests a UTC day for the whole account, shared by its keys (5,000 unless raised by hand). */
  dayLimit: number;
  /** Banned or suspended right now, with the reason and (if temporary) the end. */
  standing: Standing;
  /** Keys created since midnight UTC, revoked or not. */
  createdToday: number;
};

/** Where the account stands, read fresh from the database (not from the session). */
export async function accountStatus(userId: string, now = Date.now()): Promise<AccountStatus> {
  const db = await getDb();
  const u = schema.user;
  const [row] = await db
    .select({
      dayLimit: u.dayLimit,
      banned: u.banned,
      suspendedUntil: u.suspendedUntil,
      suspendReason: u.suspendReason,
      createdToday: sql<number>`(SELECT COUNT(*) FROM api_key WHERE user_id = ${userId} AND created_at > ${now - DAY_MS})`,
    })
    .from(u)
    .where(eq(u.id, userId));
  if (!row) return { dayLimit: 5000, standing: null, createdToday: 0 };
  return { dayLimit: row.dayLimit, standing: standing(row, now), createdToday: Number(row.createdToday) };
}

/**
 * Deletes the user and everything that belongs to them (keys, sessions, sign-in accounts, the abuse
 * guard's notes about them), and the
 * daily counts the API Worker keeps for their account and keys.
 */
export async function deleteUser(userId: string): Promise<void> {
  const db = await getDb();
  const { env } = await getCloudflareContext({ async: true });
  // The account is deleted even if the counts can't be reached; they expire after 30 days anyway.
  if (env.API) await env.API.forget(userId).catch((e) => console.error('forget usage failed', e));
  await db.batch([
    db.delete(schema.apiKey).where(eq(schema.apiKey.userId, userId)),
    db.delete(schema.abuseEvent).where(eq(schema.abuseEvent.userId, userId)),
    db.delete(schema.session).where(eq(schema.session.userId, userId)),
    db.delete(schema.account).where(eq(schema.account.userId, userId)),
    db.delete(schema.user).where(eq(schema.user.id, userId)),
  ]);
}

/** Keys worth a usage chart: active ones, and revoked ones used in the last 30 days. */
export function keysWithRecentUse(keys: KeyRow[], now = Date.now()): KeyRow[] {
  const since = new Date(now - 30 * 86_400_000).toISOString().slice(0, 10);
  return keys.filter((k) => k.revokedAt === null || (k.lastUsedOn !== null && k.lastUsedOn >= since));
}

/** Why usage can't be shown: the binding is missing ('binding') or the API Worker didn't answer ('down'). Worded in lib/ui.ts. */
export type Usage = { available: true; byKey: Record<string, { day: string; count: number }[]> } | { available: false; reason: 'binding' | 'down' };

/** Requests per day for each of the user's keys over the last `days` days, from the API Worker (service binding API). */
export async function usage(userId: string, keyIds: string[], days = 30): Promise<Usage> {
  if (keyIds.length === 0) return { available: true, byKey: {} };
  const { env } = await getCloudflareContext({ async: true });
  if (!env.API) return { available: false, reason: 'binding' };
  try {
    // In local development the binding exists but the API Worker usually isn't running: the call throws.
    return { available: true, byKey: await env.API.usage(userId, keyIds, days) };
  } catch (e) {
    console.warn('usage unavailable', e instanceof Error ? e.message : String(e));
    return { available: false, reason: 'down' };
  }
}
