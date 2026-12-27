---
title: Privacy
description: What this site and the API keep about you, and what they don't.
---

*Last updated 20 October 2026.*

We keep as little as we can, and nothing to sell or show ads with.

## When you sign in

You sign in with Google or GitHub. From them we keep:

- your **name**, **email address** and **profile picture** (its address),
- which of the two you signed in with, and the account number it gives us.

We use these only to run your account and, rarely, to write to you about your keys (for example, if a key is being misused). We don't send newsletters.

## Your keys and their use

- For each key: its **name**, its first 13 characters, a **SHA-256 fingerprint** of the whole key (never the key itself), when you made it, the last day it was used, and whether it's revoked.
- For each key, the **number of requests on each day**, kept for 30 days, so you can see them on the Usage page, and your account's total for the day, to apply its daily limit.
- A short **log of our automatic abuse checks** about your account: the days it reached its daily limit, and any suspension (when, why and until when). Kept for 90 days, with no network addresses or places.

## What we don't keep

- **Callers' network addresses.** The API uses an address only to count its requests for the current minute (the limit of 60 a minute), and never stores or logs it. This site doesn't keep it either.
- **The places searched.** We don't log the points or mosques people ask for.
- No tracking, no advertising, no analytics cookies. The only cookie is the one that keeps you signed in.

## Who else is involved

- **Cloudflare** runs this site and the API, and stores the accounts database. When sign-in protection (Turnstile) is on, Cloudflare checks your browser before you sign in.
- **Google** or **GitHub**, whichever you choose to sign in with.

## Deleting your account

**Delete account** in the dashboard deletes your account, your name, email and picture, your sign-in details and all of your keys (which stop working within a minute), the daily request counts of your keys and your account, and the abuse-check log about it.

## Contact

Questions about privacy: [contact us](https://ratilquran.com/contact?subject=api).
