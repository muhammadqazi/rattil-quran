// API keys: read from the request, hashed, and looked up in rattil-developers (cached at the edge for
// 60 seconds, found or not, so a revoked key stops working within a minute).

/** An active key, with its account and the account's day limit (shared by all the account's keys). */
export type ApiKey = { id: string; user_id: string; day_limit: number; last_used_on: string | null };

const KEY = /^rtl_live_[A-Za-z0-9]{32}$/;

/** The key from `Authorization: Bearer …` or `X-API-Key`, or null. */
export function readKey(request: Request): string | null {
  const auth = request.headers.get('Authorization');
  const bearer = auth?.match(/^Bearer\s+(\S+)\s*$/i)?.[1];
  return bearer ?? request.headers.get('X-API-Key')?.trim() ?? null;
}

/** Lowercase hex SHA-256, as the developers site stores it. */
export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The active key (not revoked, account neither banned nor suspended right now), or null. */
export async function findKey(env: Env, ctx: ExecutionContext, origin: string, key: string): Promise<ApiKey | null> {
  if (!KEY.test(key)) return null;
  const hash = await sha256(key);
  const cache = caches.default;
  // v2: rows carry user_id and the account's day_limit (v1 rows had the key's own limits). A ban or a
  // suspension, like a revoked key, takes effect when this minute-long cache entry runs out.
  const cacheKey = new Request(`${origin}/__cache/keys/v2/${hash}`);
  const hit = await cache.match(cacheKey);
  if (hit) return (await hit.json<{ key: ApiKey | null }>()).key;
  const found = await env.DEV_DB.prepare(
    `SELECT k.id, k.user_id, u.day_limit, k.last_used_on FROM api_key k JOIN "user" u ON u.id = k.user_id
     WHERE k.hash = ? AND k.revoked_at IS NULL AND u.banned = 0 AND (u.suspended_until IS NULL OR u.suspended_until < ?)`,
  )
    .bind(hash, Date.now())
    .first<ApiKey>();
  const body = JSON.stringify({ key: found ?? null });
  ctx.waitUntil(cache.put(cacheKey, new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=60' } })));
  return found ?? null;
}
