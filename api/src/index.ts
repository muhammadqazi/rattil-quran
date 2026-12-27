// The Rattil Quran public API (api.ratilquran.com). Each request is checked in this order: the
// network address's minute limit, the API key, the request itself (bad parameters and unknown mosques
// are answered without counting), the account's day limit (shared by all its keys), then it is
// answered. The website asks for nearby mosques through Internal.nearby (a service binding), which
// goes through the same checks with the same code. Every hour the abuse guard runs (src/guard.ts).
import { WorkerEntrypoint } from 'cloudflare:workers';
import openapi from '../openapi.json';
import { findKey, readKey } from './auth';
import { KEEP_DAYS, utcDay, type Hit } from './counter';
import { recordEvent, runGuard } from './guard';
import { finish, json, preflight, problem } from './http';
import { attribution, byId, nearby, PHOTOS_NOTE, type NearbyQuery } from './mosques';

export { AccountCounter } from './counter';

const DEVELOPERS = 'https://developers.ratilquran.com';
/** The public origin; Internal uses it too, so both paths share the edge cache's keys. */
const ORIGIN = 'https://api.ratilquran.com';
/** RFC 9116. Renew Expires before 2027-10-20 (and the developers site's copy in developers/public/.well-known/). */
const SECURITY_TXT = `Contact: mailto:dev@voultrex.com
Contact: https://ratilquran.com/contact?subject=api
Expires: 2027-10-20T00:00:00.000Z
Preferred-Languages: en, ar
Canonical: https://api.ratilquran.com/.well-known/security.txt
`;
/** The IP_LIMIT binding's limit in wrangler.jsonc, for the message. */
const IP_PER_MINUTE = 60;
const MAX_RADIUS = 15_000;
const MAX_LIMIT = 50;
/** The website (Internal.nearby) may ask for more at once: its map clusters them and its list pages through them. */
const MAX_INTERNAL_LIMIT = 300;
const ID = /^(osm:(node|way|relation)\/\d+|overture:[0-9a-f-]{36}|wikidata:Q\d+|qa-awqaf:\d+|community:[0-9a-f-]{36})$/;
const DECIMAL = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

export default {
  async fetch(request, env, ctx): Promise<Response> {
    try {
      return finish(await route(request, env, ctx));
    } catch (e) {
      // Never the URL or the address: they would say who searched where.
      console.error('unhandled error', e instanceof Error ? (e.stack ?? e.message) : String(e));
      return finish(problem(500, 'Please try again later.'));
    }
  },

  /** The hourly abuse guard (triggers.crons in wrangler.jsonc). Its clock is the schedule's, so tests can fix it. */
  async scheduled(controller, env): Promise<void> {
    await runGuard(env, controller.scheduledTime);
  },
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (request.method === 'OPTIONS') return preflight();
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return problem(405, `${request.method} is not supported; use GET.`, { headers: { Allow: 'GET, HEAD, OPTIONS' } });

  const busy = await addressLimited(env, request.headers.get('CF-Connecting-IP') ?? 'unknown');
  if (busy) return busy;

  const url = new URL(request.url);
  const path = url.pathname;
  if (path === '/') return json({ name: 'Rattil Quran API', docs: DEVELOPERS, openapi: `${url.origin}/openapi.json` });
  if (path === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  if (path === '/.well-known/security.txt')
    return new Response(SECURITY_TXT, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
  if (path === '/openapi.json') return json(openapi, 200, { 'Cache-Control': 'public, max-age=3600' });
  if (path === '/v1/health') return json({ status: 'ok' }, 200, { 'Cache-Control': 'no-store' });
  if (path === '/v1/mosques/nearby') return withKey(request, env, ctx, async () => nearbyRequest(nearbyParams(url.searchParams), env, ctx, url.origin));
  if (path.startsWith('/v1/mosques/')) return withKey(request, env, ctx, () => mosqueRequest(path.slice('/v1/mosques/'.length), env));
  return problem(404, `There is nothing at ${path}. See ${DEVELOPERS}.`);
}

/**
 * What `prepare` gives back: an answer that isn't counted (400, 404), or the work to do once the
 * request has been counted.
 */
type Prepared = Response | (() => Promise<Response>);

/**
 * The minute limit per network address (IP_LIMIT), or null when the request may go on. The address
 * is only the name of a count; it is not stored or logged.
 */
async function addressLimited(env: Env, address: string): Promise<Response | null> {
  const { success } = await env.IP_LIMIT.limit({ key: address });
  if (success) return null;
  return problem(429, `More than ${IP_PER_MINUTE} requests a minute from your network address. Try again in a minute.`, { headers: { 'Retry-After': '60' } });
}

const withKey = (request: Request, env: Env, ctx: ExecutionContext, prepare: () => Promise<Prepared>) =>
  keyed(env, ctx, new URL(request.url).origin, readKey(request), prepare);

/**
 * Runs the request if it has an active key whose account is within its day limit. `prepare` checks the
 * request first; what it refuses (bad parameters, an unknown mosque) does not use up the day's requests.
 * Shared by the public routes and Internal.nearby.
 */
async function keyed(env: Env, ctx: ExecutionContext, origin: string, key: string | null, prepare: () => Promise<Prepared>): Promise<Response> {
  const unauthorized = { headers: { 'WWW-Authenticate': 'Bearer realm="api.ratilquran.com"' } };
  if (!key) return problem(401, `Send your API key as "Authorization: Bearer rtl_live_…". Get one at ${DEVELOPERS}.`, unauthorized);
  const found = await findKey(env, ctx, origin, key);
  if (!found) return problem(401, 'This API key is not valid, or it has been revoked.', unauthorized);

  // One counter per account: the day limit is shared by all the account's keys.
  const counter = accountCounter(env, found.user_id);
  const prepared = await prepare();
  if (prepared instanceof Response) {
    // Not counted; the headers still say where the account stands.
    const now = await counter.peek(found.day_limit);
    return withLimits(prepared, now);
  }

  const hit: Hit = await counter.hit(found.id, found.day_limit);
  if (!hit.allowed) {
    // The first refusal of the UTC day is told to the abuse guard (once a day per account).
    if (hit.firstRefusal)
      ctx.waitUntil(
        recordEvent(env.DEV_DB, 'day_limit', found.user_id, JSON.stringify({ day: utcDay(Date.now()), limit: hit.limit }), Date.now()).catch((e) =>
          console.error('day_limit event failed', e instanceof Error ? e.message : String(e)),
        ),
      );
    const detail = `This account has made its ${hit.limit} requests for today (UTC), across all its keys. The count starts again at midnight UTC.`;
    return withLimits(problem(429, detail, { headers: { 'Retry-After': String(hit.retryAfter) } }), hit);
  }
  // Once a day per key: the Durable Object knows which request is the key's first of the day.
  if (hit.firstOfDay)
    ctx.waitUntil(env.DEV_DB.prepare('UPDATE api_key SET last_used_on = ? WHERE id = ?').bind(utcDay(Date.now()), found.id).run());

  const response = withLimits(await prepared(), hit);
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

function withLimits(response: Response, l: Pick<Hit, 'limit' | 'remaining' | 'reset'>): Response {
  response.headers.set('X-RateLimit-Limit', String(l.limit));
  response.headers.set('X-RateLimit-Remaining', String(l.remaining));
  response.headers.set('X-RateLimit-Reset', String(l.reset));
  return response;
}

function nearbyRequest(raw: RawNearby, env: Env, ctx: ExecutionContext, origin: string, maxLimit = MAX_LIMIT): Prepared {
  const q = parseNearby(raw, maxLimit);
  if (q instanceof Response) return q;
  return async () => {
    const mosques = await nearby(env, ctx, origin, q);
    return json({ query: q, mosques, attribution: attribution(mosques), photos: PHOTOS_NOTE });
  };
}

/** Looks the mosque up before counting, so an unknown id is a 404 that isn't counted. */
async function mosqueRequest(raw: string, env: Env): Promise<Prepared> {
  let id: string;
  try {
    id = decodeURIComponent(raw);
  } catch {
    id = raw;
  }
  const mosque = ID.test(id) ? await byId(env, id) : null;
  if (!mosque) return problem(404, `There is no mosque with the id "${id.slice(0, 100)}".`);
  return async () => json({ mosque, attribution: attribution([mosque]), photos: PHOTOS_NOTE });
}

/**
 * The nearby query as it came: strings from a URL, or (from Internal.nearby) numbers or strings.
 * Missing is undefined; anything else that isn't a decimal number fails its parameter's check.
 */
export type RawNearby = { lat?: unknown; lng?: unknown; radius?: unknown; limit?: unknown; kind?: unknown };

const nearbyParams = (params: URLSearchParams): RawNearby => {
  const get = (name: string) => params.get(name) ?? undefined;
  return { lat: get('lat'), lng: get('lng'), radius: get('radius'), limit: get('limit'), kind: get('kind') };
};

/** A parameter as a number: undefined when missing or empty, NaN when it isn't a plain decimal number. */
function decimal(v: unknown): number | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  if (typeof v !== 'string') return NaN;
  const t = v.trim();
  return t === '' ? undefined : DECIMAL.test(t) ? Number(t) : NaN;
}

/** The one set of rules for a nearby query (the public route and Internal.nearby, which may ask for up to `maxLimit`). */
function parseNearby(raw: RawNearby, maxLimit = MAX_LIMIT): NearbyQuery | Response {
  const bad = (param: string, detail: string) => problem(400, detail, { param });
  const lat = decimal(raw.lat);
  const lng = decimal(raw.lng);
  const radius = decimal(raw.radius) ?? 3000;
  const limit = decimal(raw.limit) ?? 20;
  const kind = raw.kind === undefined || raw.kind === null || raw.kind === '' ? null : raw.kind;
  if (lat === undefined) return bad('lat', 'lat is required: the latitude in degrees, from -90 to 90.');
  if (!(lat >= -90 && lat <= 90)) return bad('lat', 'lat must be a number from -90 to 90.');
  if (lng === undefined) return bad('lng', 'lng is required: the longitude in degrees, from -180 to 180.');
  if (!(lng >= -180 && lng <= 180)) return bad('lng', 'lng must be a number from -180 to 180.');
  if (!(radius > 0 && radius <= MAX_RADIUS)) return bad('radius', `radius must be a number of metres above 0 and at most ${MAX_RADIUS}.`);
  if (!(Number.isInteger(limit) && limit >= 1 && limit <= maxLimit)) return bad('limit', `limit must be a whole number from 1 to ${maxLimit}.`);
  if (kind !== null && kind !== 'mosque' && kind !== 'prayer_room') return bad('kind', 'kind must be "mosque" or "prayer_room".');
  return { lat, lng, radius, limit, kind };
}

const accountCounter = (env: Env, userId: string) => env.ACCOUNT_COUNTER.get(env.ACCOUNT_COUNTER.idFromName(userId));

/** What Internal.nearby gives back: the public endpoint's status and JSON body, and its limit headers as values. */
export type NearbyAnswer = {
  status: number;
  /** The same body as GET /v1/mosques/nearby: the answer, or a problem (RFC 9457). */
  body: unknown;
  /** The account's day limit, what it has left today and when the day ends (X-RateLimit-*); absent before the key is known. */
  limits?: { limit: number; remaining: number; reset: number };
  /** Seconds to wait (Retry-After), on a 429. */
  retryAfter?: number;
};

/** The longest visitor string taken (an IPv6 address is at most 45 characters). */
const MAX_VISITOR = 64;

async function answer(response: Response): Promise<NearbyAnswer> {
  const out: NearbyAnswer = { status: response.status, body: await response.json() };
  const h = response.headers;
  if (h.has('X-RateLimit-Limit'))
    out.limits = { limit: Number(h.get('X-RateLimit-Limit')), remaining: Number(h.get('X-RateLimit-Remaining')), reset: Number(h.get('X-RateLimit-Reset')) };
  if (h.has('Retry-After')) out.retryAfter = Number(h.get('Retry-After'));
  return out;
}

/** For the developers site and the website, over service bindings (not reachable from the internet). */
export class Internal extends WorkerEntrypoint<Env> {
  /**
   * Nearby mosques for the website (ratilquran.com), with the same rules, limits and counting as
   * GET /v1/mosques/nearby: `key` is the website's own API key (a secret on its Worker), `query` the
   * same parameters (except that `limit` may be up to 300; one search still counts once), and `visitor` the address of the person the website is asking for
   * (CF-Connecting-IP), which takes the place of the caller's address in the per-address minute
   * limit. It is trusted only because Internal can't be reached from the internet, and like any
   * address it is only the name of a count: never stored or logged.
   */
  async nearby(key: string, query: RawNearby, visitor: string): Promise<NearbyAnswer> {
    try {
      if (typeof visitor !== 'string' || !visitor.trim() || visitor.length > MAX_VISITOR)
        return answer(problem(400, 'visitor must be the network address of the person asking.', { param: 'visitor' }));
      const busy = await addressLimited(this.env, visitor.trim());
      if (busy) return answer(busy);
      const raw: RawNearby = query && typeof query === 'object' ? { lat: query.lat, lng: query.lng, radius: query.radius, limit: query.limit, kind: query.kind } : {};
      const response = await keyed(this.env, this.ctx, ORIGIN, typeof key === 'string' ? key : null, async () => nearbyRequest(raw, this.env, this.ctx, ORIGIN, MAX_INTERNAL_LIMIT));
      return answer(response);
    } catch (e) {
      // As in fetch(): never the query or the visitor.
      console.error('Internal.nearby failed', e instanceof Error ? (e.stack ?? e.message) : String(e));
      return answer(problem(500, 'Please try again later.'));
    }
  }

  /**
   * Requests per UTC day for each of the account's keys over the last `days` days (1 to 30), oldest
   * first, 0 for quiet days. Pass the keys that belong to `userId`; any other id just reads as 0s.
   */
  async usage(userId: string, keyIds: string[], days: number): Promise<Record<string, { day: string; count: number }[]>> {
    const n = Math.min(KEEP_DAYS, Math.max(1, Math.floor(days) || 1));
    const ids = [...new Set(keyIds)].slice(0, 100);
    if (!userId || ids.length === 0) return {};
    return (await accountCounter(this.env, userId).usage(ids, n)).keys;
  }

  /** Deletes every count the account has, when the account is deleted. */
  async forget(userId: string): Promise<void> {
    if (!userId) return;
    await accountCounter(this.env, userId).forget();
  }
}
