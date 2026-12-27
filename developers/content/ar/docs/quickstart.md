---
title: البدء السريع
description: احصل على مفتاح واعثر على المساجد القريبة من نقطة ما في نحو دقيقتين.
---

واجهة Rattil Quran البرمجية مجانية. وهي تبدأ بشيء واحد: مساجد أهل السنة والمصلّيات القريبة من نقطة ما، مع صورة حين تتوفر لدينا صورة يحق لنا مشاركتها. لكل من يستخدمها مفتاح، ولكل حساب [حدود](/ar/docs/rate-limits)، لتبقى سريعة للجميع.

## 1. احصل على مفتاح {#1-get-a-key}

[سجّل الدخول](/ar/sign-in) بحساب Google أو GitHub، وافتح [لوحة التحكم](/ar/dashboard) واختر **إنشاء مفتاح**. أعطه اسمًا تتعرّف عليه لاحقًا، كاسم التطبيق الذي سيستخدمه.

يظهر المفتاح **مرة واحدة فقط**. انسخه إلى مكان آمن، كمتغيّرات البيئة على خادمك. لا نحتفظ إلا ببصمة منه، فلا يمكننا عرضه عليك مجددًا؛ وإن أضعته فألغِه وأنشئ مفتاحًا آخر.

## 2. أرسل طلبًا {#2-make-a-request}

أرسل المفتاح في الترويسة `Authorization`. هذا الطلب يبحث عن المساجد على بُعد 3 كم من نقطة في شرق لندن:

```sh
curl -H "Authorization: Bearer $RATTIL_KEY" \
  "https://api.ratilquran.com/v1/mosques/nearby?lat=51.5155&lng=-0.0716&radius=3000"
```

ومن JavaScript (على خادمك):

```js
const url = new URL('https://api.ratilquran.com/v1/mosques/nearby');
url.search = new URLSearchParams({ lat: '51.5155', lng: '-0.0716', radius: '3000' });

const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.RATTIL_KEY}` } });
if (!res.ok) throw new Error((await res.json()).detail);
const { mosques, attribution } = await res.json();
```

## 3. اقرأ الإجابة {#3-read-the-answer}

تأتي المساجد مرتّبة من الأقرب، ومع كل منها المسافة بالمتر:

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

## 4. اعرض النسبة {#4-show-the-credit}

تأتي البيانات من OpenStreetMap وOverture Maps وWikidata، والصور من أصحابها. حيثما عرضت نتائجنا، فاعرض سطور `attribution`، وبجانب كل صورة اسم مصوّرها وترخيصها. هذا شرط لاستخدام الواجهة، وصفحة [النسبة والتراخيص](/ar/docs/attribution) تبيّن بالضبط ما عليك عرضه.

## التالي {#next}

- [المصادقة](/ar/docs/authentication): أين تحفظ المفتاح، ولماذا لا تضعه داخل تطبيق.
- [حدود الطلبات](/ar/docs/rate-limits): 5,000 طلب في اليوم لحسابك، و60 في الدقيقة من عنوان الشبكة الواحد، والترويسات التي تخبرك أين وصلت.
- [المساجد القريبة](/ar/reference/nearby): كل معامل وكل حقل.
