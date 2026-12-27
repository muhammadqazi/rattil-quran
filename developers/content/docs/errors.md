---
title: Errors
description: Every error is a JSON problem details document (RFC 9457) with the same few fields.
---

When something goes wrong, the answer has an error status and a body of type `application/problem+json`, as described in [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457):

```json
{
  "type": "https://developers.ratilquran.com/docs/errors#bad-request",
  "title": "Bad request",
  "status": 400,
  "detail": "lat must be a number from -90 to 90.",
  "param": "lat"
}
```

| Field | Meaning |
|---|---|
| `type` | A link to the explanation on this page. Stable: safe to compare against. |
| `title` | A short summary of the kind of error. |
| `status` | The HTTP status again, for when the body travels without it. |
| `detail` | What went wrong this time, in plain words. Show it to a developer, not to end users; its wording may change. |
| `param` | On `400` only: the query parameter at fault. |

Branch on the HTTP status (or `type`), never on the text of `detail`.

## 400 Bad request {#bad-request}

A parameter is missing or out of range: `lat` and `lng` are required; `radius` must be above 0 and at most 15,000 metres; `limit` a whole number from 1 to 50; `kind` either `mosque` or `prayer_room`. `param` names the one at fault. Fix the request before sending it again.

## 401 Missing or invalid API key {#unauthorized}

No key was sent, or it isn't one of ours, or it has been revoked, or its account has been suspended. See [Authentication](/docs/authentication).

## 404 Not found {#not-found}

There is no mosque with that id (it may have been removed or merged with another record), or the path doesn't exist.

## 405 Method not allowed {#method-not-allowed}

The API only reads: use `GET` (or `HEAD`). The `Allow` header lists the methods.

## 429 Too many requests {#rate-limited}

Your account is over its daily limit (shared by all its keys), or your network address is over its minute limit. Wait the number of seconds in `Retry-After`. See [Rate limits](/docs/rate-limits).

## 500 Something went wrong on our side {#server-error}

Our fault, not yours. Try again in a little while, with a growing pause between tries. If it keeps happening, check the [status](https://api.ratilquran.com/v1/health) and [tell us](https://ratilquran.com/contact?subject=api).

## Handling errors

```js
const res = await fetch(url, { headers: { Authorization: `Bearer ${key}` } });
if (!res.ok) {
  const problem = await res.json();
  if (res.status === 429) {
    const wait = Number(res.headers.get('Retry-After') ?? 60);
    // try again after `wait` seconds
  }
  throw new Error(`${problem.status} ${problem.title}: ${problem.detail}`);
}
```
