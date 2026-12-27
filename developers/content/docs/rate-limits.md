---
title: Rate limits
description: 5,000 requests a day for each account, shared by all its keys, and 60 a minute from each network address, counted exactly.
---

| Limit | Per | Resets |
|---|---|---|
| 60 requests | network address, each minute, whatever key it sends | at the start of the next minute (a fixed 60-second window) |
| 5,000 requests | account, each day, across all its keys | at midnight UTC |
| 3 active keys | account | when you revoke one |
| 6 new keys | account, any 24 hours, revoked ones included | 24 hours after each was created |

The minute limit is checked first, before the key, so it applies to every request (the health check too). We count against the address for that minute only; we don't store it.

The day limit belongs to your account, not to a key: requests made with any of your keys add up to one daily count. Every request with a valid key that we answer counts. Answers of `400` (a bad parameter) and `404` (no such mosque) don't, and nor does a request refused for being over a limit.

We also watch for abuse automatically. An account that creates more than 6 keys in 24 hours (creating and deleting keys again and again) is suspended for 7 days: its keys answer `401` within a minute and it can't create new ones. The dashboard says why and until when, and the suspension ends by itself. If you think it's a mistake, [tell us](https://ratilquran.com/contact?subject=api).

## Headers on every answer

Every answer to a request with a valid key carries your account's numbers for the day (UTC), the uncounted `400` and `404` answers too:

| Header | Meaning |
|---|---|
| `X-RateLimit-Limit` | Your account's daily limit, such as `5000` |
| `X-RateLimit-Remaining` | Requests your account has left today (UTC), across all its keys |
| `X-RateLimit-Reset` | When today's count starts again: Unix time in seconds (next midnight UTC) |

## When you're over

You get `429 Too Many Requests` with a `Retry-After` header (seconds to wait) and a [problem details](/docs/errors) body saying which limit it was.

Over the **day limit**, the answer still has the `X-RateLimit-*` headers, and `Retry-After` counts down to midnight UTC:

```json
{
  "type": "https://developers.ratilquran.com/docs/errors#rate-limited",
  "title": "Too many requests",
  "status": 429,
  "detail": "This account has made its 5000 requests for today (UTC), across all its keys. The count starts again at midnight UTC."
}
```

Over the **minute limit** for your network address, the answer has `Retry-After: 60` and no `X-RateLimit-*` headers (those describe an account, and this limit is checked before the key):

```json
{
  "type": "https://developers.ratilquran.com/docs/errors#rate-limited",
  "title": "Too many requests",
  "status": 429,
  "detail": "More than 60 requests a minute from your network address. Try again in a minute."
}
```

Wait for `Retry-After` before trying again. Retrying at once only adds to the queue.

## Staying within the limits

- **Call us from your server, and cache answers.** Mosques don't move: an answer for a place can be kept for hours or days.
- **Round the point.** Searching from a point rounded to 3 decimal places (about 100 m) lets many users share one cached answer.
- **Ask for the radius you need.** A smaller radius is faster and still exact.

## Need more?

If your app needs a higher daily limit, [tell us about it](https://ratilquran.com/contact?subject=api): what it does and roughly how many requests a day. We can raise one account's limit by hand.
