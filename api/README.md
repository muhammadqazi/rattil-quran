# Rattil Quran API (`api.ratilquran.com`)

The public API: nearby mosques and one mosque, with an API key per developer. A Cloudflare Worker,
no framework.

| Path | Key | What |
|---|---|---|
| `GET /v1/mosques/nearby?lat&lng[&radius][&limit][&kind]` | yes | Mosques within `radius` metres (default 3000, max 15000), closest first; `limit` 1–50 (20); `kind` = `mosque` or `prayer_room` |
| `GET /v1/mosques/{id}` | yes | One mosque (`osm:way/123`, `overture:<uuid>`, `wikidata:Q123`; as is or URL-encoded) |
| `GET /v1/health` | no | `{"status":"ok"}` |
| `GET /openapi.json` | no | `openapi.json` in this folder, written by hand |
| `GET /robots.txt` | no | Disallow everything; every answer also sends `X-Robots-Tag: noindex` |
| `GET /.well-known/security.txt` | no | RFC 9116 contacts; `Expires` 2027-10-20, renew it (and the developers site's copy) before then |

Each request is checked in this order: 60 a minute per network address (whatever key is used), the
key (SHA-256 looked up in `rattil-developers` with its account's `user.day_limit`, cached 60 s; refused
when revoked, the account banned, or `user.suspended_until` still ahead), the request itself (a 400 for
bad parameters, or a 404 for a mosque id that is malformed or unknown, is answered without counting), the
account's UTC-day limit (default 5,000, shared by all the account's keys), then answered. There is no
per-key minute limit. A ban or suspension, like a revoked key, takes effect within a minute (the cache). `X-RateLimit-Limit` / `-Remaining` are the account's day limit and what it has
left today; `X-RateLimit-Reset` is the next midnight UTC. They come on 400 and 404 answers too (read without counting).

Every answer carries `Strict-Transport-Security: max-age=31536000; includeSubDomains`,
`X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`,
`Referrer-Policy: no-referrer` and `Cross-Origin-Resource-Policy: cross-origin` (web pages anywhere may
call the API, with CORS), set in `finish()` in `src/http.ts`.
Errors are RFC 9457 problem details. Rows with `source = 'google'` and anything on
`mosque_blocklist` are never served (only `osm`, `overture` and `wikidata` rows are).

## Code

- `src/index.ts`: routes, key check and limits, parameters; `Internal` (usage and forget for the developers site, nearby for the website).
- `src/geohash.ts`: the map squares to read for a circle, neighbours across 180° and the poles, haversine.
- `src/mosques.ts`: the queries, the hour-long edge cache per square, the response shape and attribution.
- `src/counter.ts`: the `AccountCounter` Durable Object.
- `src/guard.ts`: the hourly abuse guard (below).
- `src/auth.ts`, `src/http.ts`: key lookup; JSON, problem details and common headers.

## Bindings

| Binding | What |
|---|---|
| `MOSQUES_DB` | D1 `rattil-mosques`, read only (`mosques`, `mosque_photos`, `mosque_blocklist`) |
| `DEV_DB` | D1 `rattil-developers`: reads `api_key` joined to `user` (for `user.day_limit`); writes `api_key.last_used_on` (once a key a day) and `abuse_event`; the guard also writes `user.suspended_until` / `suspend_reason` |
| `EMAIL` | Email Sending (`send_email`, `remote: true`): the guard's alerts, from `noreply@ratilquran.com` to `ALERT_TO` |
| `ACCOUNT_COUNTER` | Durable Object `AccountCounter` (SQLite), one per account (`idFromName(user_id)`): exact counts per UTC day and key, the day total checked against the account's limit, refused requests not counted, 30 days kept |
| `IP_LIMIT` | Workers Rate Limiting, 60 a minute keyed by `CF-Connecting-IP` (not stored, not logged) |
| `Internal` (entrypoint) | Not a binding here: the developers site binds `{ "binding": "API", "service": "rattil-api", "entrypoint": "Internal" }` and calls `env.API.usage(userId, keyIds, days)` (per key, each of the last 1–30 UTC days, oldest first, 0s included) and `env.API.forget(userId)` (when the account is deleted). The website binds it as `MOSQUE_API` and calls `nearby` (below) |

Secret: `ALERT_TO` (`npx wrangler secret put ALERT_TO`, the address for the guard's alerts, e.g.
`dev@voultrex.com`). Without it, or without the `EMAIL` binding, the guard still acts and records, and
records that it skipped the email.

Request logs (`invocation_logs`) are off, since they would keep every URL and so every point searched.

## The website (`Internal.nearby`)

ratilquran.com's Nearby mosques page asks this Worker through a service binding (`MOSQUE_API`,
entrypoint `Internal`), never over the internet, so its key can't be seen or copied from a browser:

```ts
nearby(key: string, query: { lat, lng, radius?, limit?, kind? }, visitor: string)
  : Promise<{ status: number; body: unknown; limits?: { limit, remaining, reset }; retryAfter?: number }>
```

- `key` is the website's own API key (the secret `RATTIL_API_KEY` on the website Worker), on an account
  with `day_limit` 100,000. Its requests count on that account's `AccountCounter` like any other, so
  they show on its Usage page.
- `query` takes the public endpoint's parameters as numbers or strings, checked by the same
  `parseNearby` (same 400s with `param`, not counted), except that `limit` may be up to 300 here (the
  public endpoint stays at 50): the website's map clusters the results and its list pages through
  them. One search is still one request on the account's count.
- `visitor` is the person's `CF-Connecting-IP`, as the website saw it. It takes the place of the
  caller's address in the 60-a-minute limit (the same `IP_LIMIT` counts, so a person calling the API
  directly and through the website shares one), and is trusted only because `Internal` can't be reached
  from the internet. Never stored or logged. A missing, empty or overlong one is a 400 (`param:
  "visitor"`), so a website bug can't put every visitor in one bucket.
- `status` and `body` are exactly what `GET /v1/mosques/nearby` would answer (the same code builds
  the same `Response`, which is then read out), and `limits` / `retryAfter` are its `X-RateLimit-*` and
  `Retry-After` headers. Anything thrown is a 500 problem; nothing about the query is logged.

The public route and `nearby` share `addressLimited`, `keyed` (key check, uncounted 400s, the day
limit, `last_used_on`, the guard's `day_limit` event) and `parseNearby`; tests in `test/internal.test.ts`.
Both use `https://api.ratilquran.com` as the edge cache's origin. Whether the Cache API keeps entries for
a service-binding call is to be confirmed live; if it doesn't, those calls just read D1.

Deploy this Worker **before** the website: a binding to an entrypoint method that isn't deployed fails.

## Abuse guard

`scheduled()` runs `runGuard(env, controller.scheduledTime)` every hour at :17 UTC (`triggers.crons`).
Every window is measured from the schedule's time. Each rule runs on its own (one failing doesn't stop
the others), records what it found in `rattil-developers.abuse_event`, and is emailed at most once in 24
hours (per account where it's about one):

| Rule | Threshold | Done automatically |
|---|---|---|
| Lift | `suspended_until` has passed | Clears `suspended_until` and `suspend_reason`; event `lifted` (no email) |
| Key churn | More than 6 keys created in 24 hours (revoked or not), account not banned or already suspended | Suspended 7 days, reason "Creating and deleting keys repeatedly"; event `suspended`; email. Not repeated within 24 hours of an earlier suspension (so a lift by hand sticks) |
| Sign-up wave | More than 30 new accounts in an hour | Email only (event `signup_wave`) |
| Limit pressure | `day_limit` events on 3+ of the last 7 days | Email only (event `limit_pressure`): they may need a raise |
| Form flood | More than 50 rows in an hour across `rattil-mosques` `mosque_submissions`, `reports`, `messages` (read only) | Email only (event `form_flood`) |

`day_limit` events are written by the request path: the `AccountCounter` reports an account's first
refused request of each UTC day (once), recorded with `ctx.waitUntil`. Each email is recorded as an
`email` event (`sent`, `skipped`, `failed: <code>`); a failed email is not retried. Events older than
90 days are deleted. Thresholds are `RULES` in `src/guard.ts`.

Try it locally: `npx wrangler dev`, then `curl "http://localhost:8787/cdn-cgi/local/scheduled?time=<ms>"`.

## Run and test

```bash
cd api
npm install            # .npmrc sets legacy-peer-deps (npm trips over vitest's optional peers otherwise)
npm test               # vitest in the Workers runtime, local D1 seeded from test/sql/
npx tsc --noEmit
npx wrangler types     # after changing wrangler.jsonc
```

To run it locally (`npx wrangler dev`), seed the local databases with the test data first; the test
keys are in `test/keys.ts`:

```bash
npx wrangler d1 execute rattil-mosques --local --file test/sql/mosques/0001_mosques.sql
npx wrangler d1 execute rattil-developers --local --file test/sql/developers/0001_developers.sql
npx wrangler dev
```

## Deploy

```bash
cd api
npx wrangler deploy --dry-run   # builds and checks the config, uploads nothing
npx wrangler deploy             # the Worker on api.ratilquran.com (Cloudflare adds the DNS record)
```

Before the first deploy, the developers site's first migration must have created `user` and
`api_key` in `rattil-developers`; until then every keyed request answers 500. This version reads
`user.day_limit`, which the developers site's migration 0002 adds (it also drops
`api_key.minute_limit` and `api_key.day_limit`, which the previous version reads). Apply 0002 and
deploy this back to back: whichever goes first, keyed requests answer 500 until the other is done.
The key lookup and the guard also read `user.suspended_until` and write `abuse_event`, which the
developers site's migration 0003 adds: apply 0003 **before** deploying this version (0003 only adds,
so the version already live keeps working with it).

Durable Object migrations: `v1` made `KeyCounter` (one per key); `v2` makes `AccountCounter` and
deletes `KeyCounter` with all its counts (they were only test counts). Keep both entries; add new
ones with new tags.
