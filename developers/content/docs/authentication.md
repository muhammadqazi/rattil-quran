---
title: Authentication
description: Every request except the health check needs an API key, sent in a header.
---

## Sending the key

Put the key in the `Authorization` header as a bearer token:

```http
Authorization: Bearer rtl_live_…
```

`X-API-Key: rtl_live_…` works too, if your tool makes custom headers easier than bearer tokens. Keys are never accepted in the address (a query string ends up in logs and browser history).

`GET /v1/health` is the only endpoint that needs no key. `HEAD` is answered like `GET`, without the body.

## What a key looks like

A key is `rtl_live_` followed by 32 letters and digits. The dashboard shows only its first 13 characters (`rtl_live_` and four more), so you can tell your keys apart.

We store a SHA-256 fingerprint of each key, never the key itself. That's why it's shown only once, when you create it.

## Keys and accounts

- Up to **3 active keys** per account, and up to 6 new ones in any 24 hours. Use one per app or environment, so you can revoke one without stopping the others. They share your account's daily limit (see [Rate limits](/docs/rate-limits)).
- **Revoking** a key in the dashboard stops it within a minute (keys are checked against a copy cached for up to 60 seconds).
- A revoked key can't be brought back. Create a new one instead.
- Deleting your account deletes all of its keys.

## Keep the key on your server

A key inside a mobile app or a web page can be read by anyone who looks. Two ways to deal with that:

1. **Call us from your server** and pass the results on to your app. This is the safe choice, and lets you cache answers for your users.
2. **Accept that your account's limit is your app's limit.** If someone copies the key, their requests count against your account; revoke the key and ship a new one if that happens.

The API sends CORS headers, so browser calls work, but the key is then visible in the page.

## When the key is wrong

A missing, malformed, unknown or revoked key gets `401` with a [problem details](/docs/errors) body and a `WWW-Authenticate: Bearer` header:

```json
{
  "type": "https://developers.ratilquran.com/docs/errors#unauthorized",
  "title": "Missing or invalid API key",
  "status": 401,
  "detail": "This API key is not valid, or it has been revoked."
}
```
