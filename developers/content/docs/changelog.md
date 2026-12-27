---
title: Changelog
description: What changed in the API, newest first. Changes that could break your code get a new version in the path.
---

Additions (new fields, new endpoints, new values) can come without notice, so read JSON tolerantly: ignore fields you don't know. Anything that would break working code gets a new path (`/v2/…`), and `/v1` keeps working.

## 21 October 2026: Qatar's official mosques

- 1,310 mosques in Qatar from the Ministry of Endowments and Islamic Affairs' list, with their official Arabic names, areas and exact positions. They are a new `source`, `qa-awqaf` (ids like `qa-awqaf:968`); credit them as on [attribution](/docs/attribution).
- Where we already had the same mosque from Overture, the official entry replaced it.

## 20 October 2026: fairer counting

- Answers of `400` (a bad parameter) and `404` (no such mosque) no longer count against the day limit; they still carry the `X-RateLimit-*` headers.
- An account may create up to 6 keys in any 24 hours (still 3 active at once).
- Accounts that create and delete keys again and again (more than 6 in 24 hours) are suspended automatically for 7 days; their keys answer `401` until then. See [rate limits](/docs/rate-limits).
- `/.well-known/security.txt` on both sites, for reporting security problems.

## October 2026: version 1

The first version of the API.

- `GET /v1/mosques/nearby`: Sunni mosques and prayer rooms near a point, closest first, with exact distances. Radius up to 15 km, up to 50 results.
- `GET /v1/mosques/{id}`: one mosque.
- `GET /v1/health`: whether the API is up (no key needed).
- Keys from the [dashboard](/dashboard), up to 3 per account: 5,000 requests a day for the account, shared by its keys, and 60 a minute from each network address.
- Errors as RFC 9457 problem details; `X-RateLimit-*` headers on every answer to a valid key.
- The OpenAPI description at [api.ratilquran.com/openapi.json](https://api.ratilquran.com/openapi.json).

Planned, with no dates yet: prayer times by location, Quran text and translations, small client libraries.
