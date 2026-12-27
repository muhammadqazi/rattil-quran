# Rattil Quran website

Next.js 16 (App Router, Cache Components), Tailwind CSS 4, Better Auth, Drizzle + libSQL.


## Run it

```bash
npm install
cp .env.example .env.local      # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
npm run db:migrate              # creates local.db
npm run db:seed                 # the first articles
npx wrangler d1 execute rattil-mosques --local --file d1/forms.sql   # tables for the forms (local only)
npm run dev -- --port 3100
```

Make yourself an admin after signing up on the site:

```bash
npm run make-admin -- you@example.com admin
```

Roles: **reader** (bookmarks), **author** (writes and sends articles for review), **moderator** (publishes or returns them with a note), **admin** (also gives people roles).

## Content

- `data/` is generated from the Tanzil downloads in `data-src/` by `npm run data`. Tanzil's text is reproduced verbatim (its licence requires it) and every derived file carries its notice.
- English is Pickthall (public domain). Recitations stream from mp3quran.net.
- Hadith quoted anywhere on the site must be checked against the Arabic source with its number, as in the app.

## Deploy (Cloudflare Workers)

The live site runs on Cloudflare Workers through the OpenNext adapter (`wrangler.jsonc`, `open-next.config.ts`).

- `scripts/deploy-cloudflare.sh` builds and deploys (`build` builds only, `preview` runs the Worker locally). It builds from a copy of this folder in `~/.cache/ratilquran-cf-build` without the `.env` files, because the adapter packs every `.env` file into the Worker.
- Workers have no disk, so the script copies `data/` and `assets/fonts/` into the static assets under `/_data`, and `lib/data.ts` reads them from there (from disk under Node).
- Runtime variables (a database, accounts) are set on the Worker in the Cloudflare dashboard, not in `.env` files.
- Security headers: `lib/security-headers.ts` (pages, via `next.config.ts`) and the `/*` block of `public/_headers` (static files, which Cloudflare serves without the Worker). The two must match; `scripts/prepare-static.mjs` checks this before every dev start and build, and also copies MapLibre's worker into `public/`.

## Deploy (Vercel)

- Project root directory: `web`.
- Environment: `NEXT_PUBLIC_SITE_URL` (the real domain), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `DATABASE_URL` + `DATABASE_AUTH_TOKEN` (a hosted libSQL database such as Turso; SQLite files don't persist on serverless).
- In this order: create the database, run `npm run db:migrate` (and `npm run db:seed` for the first articles) with its `DATABASE_URL`, set the environment on Vercel, then deploy. The build reads published articles; with no database it still builds, just without articles.
- `/privacy.html` (linked from both store listings) is served by a rewrite to `/privacy`.

## Nearby mosques (`/nearby-mosques`)

- Mosques come from our API Worker through the `MOSQUE_API` service binding (`Internal.nearby`, up to
  300 at a time) with the secret `RATTIL_API_KEY`, from a Server Action (`app/nearby-actions.ts`):
  same-origin only, `NEARBY_LIMIT` 30 a minute per visitor, the point rounded to 4 decimals. The map
  clusters the results; the list shows 25 at a time.
- Place search asks OpenStreetMap's Nominatim from the server (never the browser), only when Search is
  pressed, as its usage policy requires (https://operations.osmfoundation.org/policies/nominatim/):
  identified by User-Agent and Referer, `PLACE_LIMIT` 10 a minute per visitor, `NOMINATIM_LIMIT` 50 a
  minute for the site (per Cloudflare location), answers cached 7 days under a hash of the query.
  Setting the Worker variable `PLACE_SEARCH=off` turns it off without a deploy (the policy asks that it
  can be switched off). Queries are never logged.
- Clicking an empty spot on the map, or dragging the search marker, searches there.

## Prayer alerts in the browser

Opt-in, and worked out entirely in the browser: settings live in localStorage, and any open tab raises the notification at the right minute through `public/sw.js`. Alerts while the browser is closed would need Web Push from a server that knows each person's location, which the privacy promise rules out; the app covers that.
