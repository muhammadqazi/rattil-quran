---
title: Attribution and licences
description: What to show wherever you use our results, and what each source's licence asks of you.
---

The mosques come from open data, and the photos from the people who took them. Using the API is free, on one condition: **credit them where you show our results.** Each answer tells you what to show.

## The attribution lines

Every answer has an `attribution` list with one entry for each source among the mosques in it:

```json
"attribution": [
  {
    "source": "osm",
    "text": "© OpenStreetMap contributors",
    "licence": "ODbL 1.0",
    "licence_url": "https://opendatacommons.org/licenses/odbl/1-0/"
  }
]
```

Show each `text`, linked to its `licence_url` or to the source, near the results: under a map, at the foot of a list, or on a screen one tap away that is clearly labelled (for example *Map data credits*). Each mosque's `source` field says which line it belongs to.

## The sources

| `source` | Where it comes from | Licence | What it asks |
|---|---|---|---|
| `osm` | [OpenStreetMap](https://www.openstreetmap.org/copyright) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | Credit "© OpenStreetMap contributors". **Share-alike**: if you build and make public a database from it, offer that database under the ODbL too. |
| `overture` | [Overture Maps Foundation](https://overturemaps.org) | [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/) | Credit "© Overture Maps Foundation" and keep the licence notice. No share-alike. |
| `wikidata` | [Wikidata](https://www.wikidata.org) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Nothing required. We show the credit anyway, and so should you. |
| `qa-awqaf` | Qatar's Ministry of Endowments and Islamic Affairs ([awqaf.gov.qa](https://www.awqaf.gov.qa)), its list of mosque locations (March 2024) | No licence stated | Credit "Ministry of Endowments and Islamic Affairs, Qatar". Qatar's mosques only; names are in Arabic and `address` is the area. |

### What share-alike means here

Showing OpenStreetMap-derived mosques in your app, on a map or in a list, is a *produced work*: you credit OpenStreetMap and that's all. If you copy them into a database of your own and make that public, it becomes a *derivative database*, and you must offer it under the ODbL. In any case, our [terms](/terms) don't allow copying the dataset in bulk.

## Photos

A mosque's `photo` is `null` or an object with its credit:

```json
"photo": {
  "url": "https://photos.ratilquran.com/mosques/…/1.webp",
  "width": 800,
  "height": 600,
  "author": "…",
  "licence": "CC BY-SA 4.0",
  "licence_url": "https://creativecommons.org/licenses/by-sa/4.0",
  "source_page": "https://commons.wikimedia.org/wiki/File:…"
}
```

Wherever you show the photo, show next to it (or one tap away, on the photo itself):

- the **author**,
- the **licence**, linked to `licence_url`,
- a link to the photo's **page** (`source_page`), where its full details are.

For example: *Photo: A. Author, CC BY-SA 4.0, via Wikimedia Commons*. Don't crop out a watermark or present the photo as your own. Photos licensed CC BY-SA ask that changed versions you publish carry the same licence.

## Not in the API

- **Google data.** Our own app and website show some details from Google Places, whose terms don't allow passing them on. None of it is ever in the API.
- Places we have taken out by hand (our block list).

Spotted a wrong or missing mosque? [Tell us](https://ratilquran.com/contact?subject=api).
