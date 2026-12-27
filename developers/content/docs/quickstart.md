---
title: Quickstart
description: Get a key and find the mosques near a point in about two minutes.
---

The Rattil Quran API is free. It starts with one thing: Sunni mosques and prayer rooms near a point, with a photo where we have one we may pass on. Every caller has a key, and every account has [limits](/docs/rate-limits), so it stays fast for everyone.

## 1. Get a key

[Sign in](/sign-in) with Google or GitHub, open the [dashboard](/dashboard) and choose **Create key**. Give it a name you'll recognise later, such as the app it's for.

The key is shown **once**. Copy it somewhere safe, such as your server's environment variables. We keep only a fingerprint of it, so we can't show it to you again; if you lose it, revoke it and create another.

## 2. Make a request

Send the key in the `Authorization` header. This asks for mosques within 3 km of a point in east London:

```sh
curl -H "Authorization: Bearer $RATTIL_KEY" \
  "https://api.ratilquran.com/v1/mosques/nearby?lat=51.5155&lng=-0.0716&radius=3000"
```

From JavaScript (on your server):

```js
const url = new URL('https://api.ratilquran.com/v1/mosques/nearby');
url.search = new URLSearchParams({ lat: '51.5155', lng: '-0.0716', radius: '3000' });

const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.RATTIL_KEY}` } });
if (!res.ok) throw new Error((await res.json()).detail);
const { mosques, attribution } = await res.json();
```

## 3. Read the answer

Mosques come closest first, each with its distance in metres:

```json
{
  "query": { "lat": 51.5155, "lng": -0.0716, "radius": 3000, "limit": 20, "kind": null },
  "mosques": [
    {
      "id": "osm:way/150558747",
      "name": "East London Mosque",
      "kind": "mosque",
      "location": { "lat": 51.5175, "lng": -0.0653 },
      "distance_m": 489,
      "address": "82-92 Whitechapel Rd",
      "country": "GB",
      "photo": null,
      "source": "osm"
    }
  ],
  "attribution": [
    {
      "source": "osm",
      "text": "© OpenStreetMap contributors",
      "licence": "ODbL 1.0",
      "licence_url": "https://opendatacommons.org/licenses/odbl/1-0/"
    }
  ],
  "photos": "Show each photo with its credit: the author, the licence (linked to licence_url) and a link to source_page."
}
```

## 4. Show the credit

The data comes from OpenStreetMap, Overture Maps and Wikidata, and the photos from their authors. Wherever you show our results, show the `attribution` lines and, next to each photo, its author and licence. It's a condition of using the API; [Attribution and licences](/docs/attribution) says exactly what to show.

## Next

- [Authentication](/docs/authentication): where to keep the key, and why not in an app.
- [Rate limits](/docs/rate-limits): 5,000 a day for your account, 60 a minute from one network address, and the headers that tell you where you are.
- [Nearby mosques](/reference/nearby): every parameter and field.
