/**
 * API keys (the API Worker in api/ checks them the same way):
 * - key:    'rtl_live_' + 32 characters from [A-Za-z0-9], crypto-random
 * - hash:   lowercase hex SHA-256 of the whole key (the only thing stored)
 * - prefix: the first 13 characters ('rtl_live_' + 4), shown in the dashboard
 * - id:     'key_' + 16 random hex
 * No imports, so it runs in Workers, Node and the tests alike.
 */

export const KEY_PREFIX = 'rtl_live_';
export const KEY_RANDOM_LENGTH = 32;
export const PREFIX_LENGTH = 13;
export const MAX_ACTIVE_KEYS = 3;
/** Keys an account may create each UTC day, revoked or not (on top of MAX_ACTIVE_KEYS at once). */
/** New keys an account may create in any 24 hours (revoked ones included). It matches the abuse
 * guard in api/src/guard.ts, which suspends an account that creates more than 6 in 24 hours. */
export const MAX_KEYS_PER_DAY = 6;
export const MAX_NAME_LENGTH = 60;

const BASE62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** `length` characters from [A-Za-z0-9]. Bytes of 248 and above are skipped, so each character is equally likely. */
export function randomBase62(length: number): string {
  let out = '';
  const bytes = new Uint8Array(64);
  while (out.length < length) {
    crypto.getRandomValues(bytes);
    for (const b of bytes) {
      if (b >= 248) continue; // 248 = 62 * 4
      out += BASE62[b % 62];
      if (out.length === length) break;
    }
  }
  return out;
}

export function randomHex(bytes: number): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export type NewKey = { id: string; key: string; prefix: string; hash: string };

/** A new key. `key` is shown to its owner once and never stored. */
export async function generateKey(): Promise<NewKey> {
  const key = KEY_PREFIX + randomBase62(KEY_RANDOM_LENGTH);
  return { id: `key_${randomHex(8)}`, key, prefix: key.slice(0, PREFIX_LENGTH), hash: await sha256Hex(key) };
}

export const KEY_PATTERN = /^rtl_live_[A-Za-z0-9]{32}$/;

/** A key's name: trimmed, inner whitespace collapsed, at most 60 characters. Null when empty. */
export function cleanKeyName(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const name = input.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trim();
  return name || null;
}

/** Midnight UTC at the start of the day `now` falls in (ms). */
export const utcDayStart = (now: number) => Math.floor(now / 86_400_000) * 86_400_000;

/** Why an account may not use its keys or make new ones right now, if it may not. */
export type Standing = { kind: 'banned'; reason: string | null } | { kind: 'suspended'; until: number; reason: string | null } | null;

/**
 * From the account's row: banned (by hand, for good) or suspended (until a time, often by the API's
 * hourly abuse guard). A suspension whose time has passed no longer counts, even before the guard lifts it.
 */
export function standing(row: { banned: boolean; suspendedUntil: number | null; suspendReason: string | null }, now = Date.now()): Standing {
  if (row.banned) return { kind: 'banned', reason: row.suspendReason };
  if (row.suspendedUntil !== null && row.suspendedUntil >= now) return { kind: 'suspended', until: row.suspendedUntil, reason: row.suspendReason };
  return null;
}
