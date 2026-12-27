---
title: الأخطاء
description: كل خطأ مستند JSON من نوع problem details (RFC 9457) بالحقول القليلة نفسها.
---

حين يحدث خطأ، تحمل الإجابة رمز حالة خطأ ومحتوى من نوع `application/problem+json`، كما يصفه [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457):

```json
{
  "type": "https://developers.ratilquran.com/docs/errors#bad-request",
  "title": "Bad request",
  "status": 400,
  "detail": "lat must be a number from -90 to 90.",
  "param": "lat"
}
```

| الحقل | معناه |
|---|---|
| `type` | رابط إلى شرح الخطأ في هذه الصفحة. ثابت: يمكنك المقارنة به بأمان. |
| `title` | ملخّص قصير لنوع الخطأ. |
| `status` | رمز حالة HTTP مرة أخرى، لحالات انتقال المحتوى دونه. |
| `detail` | ما الذي حدث هذه المرة، بكلمات واضحة. اعرضه للمطوّر لا للمستخدم النهائي؛ فقد تتغيّر صياغته. |
| `param` | مع `400` فقط: معامل الاستعلام الذي فيه الخطأ. |

اجعل منطقك يتفرّع حسب رمز حالة HTTP (أو `type`)، ولا تعتمد أبدًا على نص `detail`.

نصوص الأخطاء التي تعيدها الواجهة بالإنجليزية، كما في الأمثلة.

## 400 طلب غير صالح {#bad-request}

معامل مفقود أو خارج النطاق: `lat` و`lng` مطلوبان؛ و`radius` يجب أن يكون أكبر من 0 وبحد أقصى 15,000 متر؛ و`limit` عدد صحيح من 1 إلى 50؛ و`kind` إما `mosque` أو `prayer_room`. ويذكر `param` المعامل الذي فيه الخطأ. صحّح الطلب قبل إرساله مجددًا.

## 401 مفتاح API مفقود أو غير صالح {#unauthorized}

لم يُرسل مفتاح، أو المفتاح ليس من مفاتيحنا، أو أُلغي، أو أُوقف حسابه. انظر [المصادقة](/ar/docs/authentication).

## 404 غير موجود {#not-found}

لا يوجد مسجد بهذا المعرّف (ربما حُذف أو دُمج مع سجل آخر)، أو المسار غير موجود.

## 405 الطريقة غير مسموح بها {#method-not-allowed}

الواجهة للقراءة فقط: استخدم `GET` (أو `HEAD`). وتذكر الترويسة `Allow` الطرق المسموح بها.

## 429 طلبات كثيرة جدًا {#rate-limited}

تجاوز حسابك حدّه اليومي (الذي تتشاركه كل مفاتيحه)، أو تجاوز عنوان شبكتك حد الدقيقة. انتظر عدد الثواني المذكور في `Retry-After`. انظر [حدود الطلبات](/ar/docs/rate-limits).

## 500 حدث خطأ من جهتنا {#server-error}

الخطأ منّا لا منك. حاول مجددًا بعد قليل، مع إطالة الانتظار بين كل محاولة وأخرى. وإن تكرّر ذلك، فتحقق من [حالة الخدمة](https://api.ratilquran.com/v1/health) و[أخبرنا](https://ratilquran.com/contact?subject=api).

## التعامل مع الأخطاء {#handling-errors}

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
