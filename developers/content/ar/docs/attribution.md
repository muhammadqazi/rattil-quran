---
title: النسبة والتراخيص
description: ما عليك عرضه حيثما استخدمت نتائجنا، وما يطلبه منك ترخيص كل مصدر.
---

تأتي بيانات المساجد من مصادر بيانات مفتوحة، والصور من الذين التقطوها. استخدام الواجهة مجاني بشرط واحد: **أن تنسب البيانات إلى أصحابها حيثما عرضت نتائجنا.** وكل إجابة تخبرك بما عليك عرضه.

## سطور النسبة {#the-attribution-lines}

في كل إجابة قائمة `attribution` فيها عنصر لكل مصدر من مصادر المساجد الواردة فيها:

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

اعرض كل `text`، مربوطًا بـ`licence_url` الخاص به أو بالمصدر، قرب النتائج: تحت الخريطة، أو في أسفل القائمة، أو في شاشة على بُعد نقرة واحدة تحمل عنوانًا واضحًا (مثل *مصادر بيانات الخريطة*). ويبيّن الحقل `source` في كل مسجد أي سطر ينتمي إليه.

## المصادر {#the-sources}

| `source` | من أين تأتي | الترخيص | ما يطلبه |
|---|---|---|---|
| `osm` | [OpenStreetMap](https://www.openstreetmap.org/copyright) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | اذكر "© OpenStreetMap contributors". **المشاركة بالمثل**: إن بنيت قاعدة بيانات منها ونشرتها للعموم، فعليك إتاحة تلك القاعدة بترخيص ODbL أيضًا. |
| `overture` | [Overture Maps Foundation](https://overturemaps.org) | [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/) | اذكر "© Overture Maps Foundation" وأبقِ إشعار الترخيص. لا مشاركة بالمثل. |
| `wikidata` | [Wikidata](https://www.wikidata.org) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | لا يُشترط شيء. نعرض النسبة على أي حال، وينبغي أن تفعل مثلنا. |
| `qa-awqaf` | وزارة الأوقاف والشؤون الإسلامية في قطر ([awqaf.gov.qa](https://www.awqaf.gov.qa))، قائمة مواقع المساجد (مارس 2024) | لا ترخيص مذكور | اذكر "وزارة الأوقاف والشؤون الإسلامية، قطر". مساجد قطر فقط؛ الأسماء بالعربية و`address` هو اسم المنطقة. |

### ماذا تعني المشاركة بالمثل هنا {#what-share-alike-means-here}

عرض المساجد المأخوذة من OpenStreetMap في تطبيقك، على خريطة أو في قائمة، يُعدّ *عملًا منتجًا* (produced work): تنسب البيانات إلى OpenStreetMap وهذا كل شيء. أما إن نسختها إلى قاعدة بيانات خاصة بك ونشرتها للعموم، فإنها تصبح *قاعدة بيانات مشتقة* (derivative database)، وعليك إتاحتها بترخيص ODbL. وفي كل الأحوال، لا تسمح [شروطنا](/ar/terms) بنسخ مجموعة البيانات بالجملة.

## الصور {#photos}

قيمة `photo` في المسجد إما `null` أو كائن يحمل نسبة الصورة:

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

حيثما عرضت الصورة، فاعرض بجانبها (أو على بُعد نقرة واحدة، على الصورة نفسها):

- اسم **المصوّر**،
- **الترخيص**، مربوطًا بـ`licence_url`،
- رابطًا إلى **صفحة** الصورة (`source_page`)، حيث تفاصيلها الكاملة.

مثلًا: *الصورة: A. Author، بترخيص CC BY-SA 4.0، عبر Wikimedia Commons*. لا تقصّ علامة مائية، ولا تقدّم الصورة على أنها من عملك. والصور المرخّصة بـCC BY-SA تشترط أن تحمل النسخ المعدّلة التي تنشرها الترخيصَ نفسه.

## ما ليس في الواجهة {#not-in-the-api}

- **بيانات Google.** يعرض تطبيقنا وموقعنا بعض التفاصيل من Google Places، وشروطها لا تسمح بتمريرها إلى غيرنا. لا شيء منها يظهر في الواجهة أبدًا.
- الأماكن التي أزلناها يدويًا (قائمة الحجب لدينا).

لاحظت مسجدًا خاطئًا أو مفقودًا؟ [أخبرنا](https://ratilquran.com/contact?subject=api).
