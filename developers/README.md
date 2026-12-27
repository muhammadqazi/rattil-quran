# developers.ratilquran.com

Docs, sign-in, API keys and usage for the free Rattil Quran API (`api.ratilquran.com`, built in `../api`).
Next.js 16 on Cloudflare Workers through OpenNext, Better Auth
(Google and GitHub) with Drizzle on D1 `rattil-developers`.

## Run locally

```sh
npm install
cp .dev.vars.example .dev.vars        # then set BETTER_AUTH_SECRET (openssl rand -hex 32)
npm run db:migrate:local             # creates the tables in .wrangler/ (local only)
npm run dev -- --port 3200           # or the "developers" entry in ../.claude/launch.json
```

`next dev` gets its bindings from `wrangler.jsonc` (local D1 in `.wrangler/`) and its secrets from `.dev.vars`.

- **Sign-in buttons** appear only for providers whose two variables are set; with none, the page says
  "Sign-in opens soon". Turnstile is on only when both `TURNSTILE_*` are set (Cloudflare's test keys work locally:
  site `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA`).
- **Usage** comes from the API Worker over the `API` service binding. Locally it shows a note unless the API Worker is
  running too (`cd ../api && npx wrangler dev`, then restart this dev server).

Checks: `npm run typecheck`, `npm run lint`, `npm test` (key format, hashing, names; language paths; the Arabic pages
have the same files, heading anchors and code blocks as the English ones), `npm run build`.

## What's where

| | |
|---|---|
| `content/docs/*.md`, `content/terms.md`, `content/privacy.md` | The docs, terms and privacy notice: plain Markdown with a `title` / `description` header. A new file in `content/docs/` becomes `/docs/<name>`; add it to `DOCS_NAV` in `lib/site.ts`. |
| `content/ar/` | The Arabic copies, same names. Every heading sets its anchor to the English one (`## … {#rate-limited}`): the API links to `/docs/errors#<slug>`. Code blocks stay exactly as in English. |
| `app/[lang]/`, `lib/i18n.ts`, `lib/ui.ts`, `lib/lang.ts` | Two languages: English at the plain addresses (rewritten to `/en/…` in `next.config.ts`, and `/en/…` redirects back), Arabic under `/ar` with `<html lang="ar" dir="rtl">`. `lib/ui.ts` holds the interface's words in both; nav labels are in `lib/site.ts`, reference prose in `lib/reference.ts`. |
| `lib/reference.ts` | The API reference pages (parameters, fields, examples), by hand. Keep it in step with `../api/openapi.json`. |
| `lib/keys.ts` | Key format (contract in plan 6b): `rtl_live_` + 32 base62, SHA-256 hex stored, prefix = first 13 characters, id `key_` + 16 hex. |
| `lib/api-keys.ts`, `app/[lang]/dashboard/actions.ts` | Creating (at most 3 active and 10 created a UTC day, revoked ones included, and not while banned or suspended, all in one SQL statement), listing, revoking keys; deleting accounts; usage. Every action checks the session and acts only on that user's rows; Next's own check refuses server-action calls from another origin (no `serverActions.allowedOrigins`). Key hashes never leave the server. |
| `lib/auth.ts` | Better Auth, built per request from the Worker's bindings. No IP tracking, no telemetry, banned users can't sign in (suspended ones can, to read the dashboard's notice). Trusted origin: the site only. Sessions last a week, renewed daily; cookies httpOnly, SameSite=Lax, Secure with `__Secure-` on https; OAuth state and PKCE as Better Auth does them. Its own rate limit is off: it counts by network address, which we don't track (with IP tracking off it skips every request anyway); Turnstile and Cloudflare's edge rule hold back sign-in abuse. |
| `lib/security-headers.ts`, `public/_headers` | Security headers: HSTS, nosniff, `X-Frame-Options: DENY`, Referrer-Policy, Permissions-Policy, COOP, and the pages' CSP. The Worker's answers get them from `next.config.ts`; the static files from `public/_headers` (`npm test` checks the two agree). `script-src` keeps `'unsafe-inline'`: Next's inline page data and the theme script need it, and the prerendered pages can't carry a nonce. |
| `public/.well-known/security.txt` | RFC 9116 contacts. `Expires` is 2027-10-20: renew it (and the API's copy in `../api/src/index.ts`) before then. |
| `migrations/` | D1 migrations (`0001_init.sql`: Better Auth tables + `api_key`; `0002_account_limits.sql`: the day limit moves to `user`; `0003_abuse_guard.sql`: `user.suspended_until` / `suspend_reason` and `abuse_event`, for the API Worker's hourly abuse guard). `db/schema.ts` mirrors them for Drizzle; `../api/test/sql/developers/` has a test copy. |

## Database

```sh
npm run db:migrate:local                                  # local
npx wrangler d1 migrations apply DB --remote              # production (ask first; once per new migration)
```

Ban someone (they can't sign in or create keys, and the API refuses their keys within a minute):

```sh
npx wrangler d1 execute DB --remote --command "UPDATE user SET banned = 1 WHERE email = '…'"
```

Suspend someone for a while (their keys stop within a minute, they can't create keys, and the dashboard shows the
reason and the end; the API's hourly guard lifts it when the time has passed), or lift a suspension early:

```sh
npx wrangler d1 execute DB --remote --command "UPDATE user SET suspended_until = <ms>, suspend_reason = '…' WHERE email = '…'"
npx wrangler d1 execute DB --remote --command "UPDATE user SET suspended_until = NULL, suspend_reason = NULL WHERE email = '…'"
```

The guard itself (key churn → 7-day suspension; alerts for sign-up waves, accounts often at their limit and website
form floods) is described in `../api/README.md`. Its log is the `abuse_event` table, kept 90 days; deleting an account
deletes its rows there too.

Raise one account's daily limit (shared by its keys; the 60-a-minute limit is per network address, in the API Worker):
`UPDATE user SET day_limit = 20000 WHERE email = '…'`.

## Deploy

```sh
scripts/deploy.sh           # build from a copy without .env/.dev.vars files, then deploy
scripts/deploy.sh build     # build only
scripts/deploy.sh preview   # run the built Worker locally
```

`preview` (and `deploy`) copy the prebuilt pages into the Worker's assets first; a plain `wrangler dev` on the build
folder skips that, so the docs, terms and privacy pages fail there (they can't read `content/` at run time).

The Worker is `rattil-developers` on the custom domain `developers.ratilquran.com` (no workers.dev address). It needs the
`rattil-api` Worker deployed first (service binding `API` → entrypoint `Internal`).

### Secrets

Set once per secret with `npx wrangler secret put <NAME>`:

| Secret | What |
|---|---|
| `BETTER_AUTH_SECRET` | Random, 32+ characters (`openssl rand -hex 32`). Signs session cookies. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth client; redirect URI `https://developers.ratilquran.com/api/auth/callback/google`. |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | GitHub OAuth app; callback `https://developers.ratilquran.com/api/auth/callback/github`. |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Turnstile widget for `developers.ratilquran.com`, checked before each sign-in. |

`BETTER_AUTH_URL` is a plain variable in `wrangler.jsonc`.
