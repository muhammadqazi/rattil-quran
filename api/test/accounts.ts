// Accounts and keys made inside a test, for cases the fixed rows in test/sql/ don't cover.
import { env } from 'cloudflare:workers';
import { sha256 } from '../src/auth';

const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
let n = 0;

export type Account = {
  id: string;
  createdAt?: number;
  dayLimit?: number;
  banned?: boolean;
  suspendedUntil?: number | null;
  suspendReason?: string | null;
};

export async function addAccount(a: Account): Promise<void> {
  await env.DEV_DB.prepare(
    'INSERT INTO "user" (id, name, email, banned, day_limit, created_at, suspended_until, suspend_reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(a.id, a.id, `${a.id}@example.test`, a.banned ? 1 : 0, a.dayLimit ?? 5000, a.createdAt ?? Date.now(), a.suspendedUntil ?? null, a.suspendReason ?? null)
    .run();
}

/** A new key for `userId`, created at `createdAt`; gives back the key itself. */
export async function addKey(userId: string, createdAt = Date.now(), revokedAt: number | null = null): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const key = 'rtl_live_' + [...bytes].map((b) => ALNUM[b % 62]).join('');
  const id = `key_t${String(++n).padStart(15, '0')}`;
  await env.DEV_DB.prepare('INSERT INTO api_key (id, user_id, name, prefix, hash, created_at, revoked_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, userId, 'test', key.slice(0, 13), await sha256(key), createdAt, revokedAt)
    .run();
  return key;
}
