/**
 * The API reference, written by hand. Follows the API Worker (api/src) and its openapi.json; change
 * them together. The prose is in English and Arabic side by side; names, types, paths and the
 * examples are the same in both.
 */
import type { Tr } from './i18n';
import { SITE } from './site';

export type Field = { name: string; type: string; required?: boolean; description: Tr; constraints?: Tr; children?: Field[] };
export type Example = { id: string; label: string; lang: string; code: string };
export type Response = { status: string; description: string; example: unknown };

export type Endpoint = {
  slug: string;
  title: Tr;
  method: 'GET';
  path: string;
  summary: Tr;
  auth: boolean;
  pathParams?: Field[];
  queryParams?: Field[];
  /** The fields of the 200 answer. */
  fields: Field[];
  statuses: { status: string; description: Tr }[];
  examples: Example[];
  responses: Response[];
  notes?: Tr[];
};

const KEY = 'rtl_live_…';

const photoFields: Field[] = [
  { name: 'url', type: 'string (URL)', required: true, description: { en: 'The image, served from photos.ratilquran.com.', ar: 'الصورة، وتُقدَّم من photos.ratilquran.com.' } },
  { name: 'width', type: 'integer | null', required: true, description: { en: 'Width in pixels.', ar: 'العرض بالبكسل.' } },
  { name: 'height', type: 'integer | null', required: true, description: { en: 'Height in pixels.', ar: 'الارتفاع بالبكسل.' } },
  { name: 'author', type: 'string | null', required: true, description: { en: 'Who took it. Show it with the photo.', ar: 'من التقطها. اعرضه مع الصورة.' } },
  { name: 'licence', type: 'string | null', required: true, description: { en: 'Such as `CC BY-SA 4.0`. Show it with the photo.', ar: 'مثل `CC BY-SA 4.0`. اعرضه مع الصورة.' } },
  { name: 'licence_url', type: 'string | null', required: true, description: { en: 'Link the licence to this.', ar: 'اربط اسم الترخيص بهذا الرابط.' } },
  { name: 'source_page', type: 'string | null', required: true, description: { en: "The photo's own page, such as on Wikimedia Commons. Link to it.", ar: 'صفحة الصورة نفسها، على Wikimedia Commons مثلًا. ضع رابطًا إليها.' } },
];

const mosqueFields = (nearby: boolean): Field[] => [
  { name: 'id', type: 'string', required: true, description: { en: 'Stable id: `osm:node/…`, `osm:way/…`, `osm:relation/…`, `overture:<uuid>` or `wikidata:Q…`.', ar: 'معرّف ثابت: `osm:node/…` أو `osm:way/…` أو `osm:relation/…` أو `overture:<uuid>` أو `wikidata:Q…`.' } },
  { name: 'name', type: 'string', required: true, description: { en: 'The name as the source gives it, usually in the local language.', ar: 'الاسم كما يرد في المصدر، وغالبًا باللغة المحلية.' } },
  { name: 'kind', type: 'string', required: true, description: { en: '`mosque`, or `prayer_room` (a room in a mall, airport, campus and so on).', ar: '`mosque`، أو `prayer_room` (مصلّى في مركز تجاري أو مطار أو حرم جامعي وما شابه).' } },
  {
    name: 'location',
    type: 'object',
    required: true,
    description: { en: 'Where it is.', ar: 'موقعه.' },
    children: [
      { name: 'lat', type: 'number', required: true, description: { en: 'Latitude in degrees.', ar: 'خط العرض بالدرجات.' } },
      { name: 'lng', type: 'number', required: true, description: { en: 'Longitude in degrees.', ar: 'خط الطول بالدرجات.' } },
    ],
  },
  ...(nearby ? [{ name: 'distance_m', type: 'integer', required: true, description: { en: 'Metres from the point searched, rounded. Straight-line (great-circle) distance.', ar: 'المسافة بالمتر من النقطة التي بحثت عنها، مقرّبة. مسافة في خط مستقيم (على الدائرة العظمى).' } }] : []),
  { name: 'address', type: 'string | null', required: true, description: { en: 'Street address, when the source has one.', ar: 'عنوان الشارع، إن وُجد في المصدر.' } },
  { name: 'country', type: 'string | null', required: true, description: { en: 'ISO 3166-1 alpha-2 code, such as `GB`.', ar: 'رمز ISO 3166-1 alpha-2، مثل `GB`.' } },
  { name: 'photo', type: 'object | null', required: true, description: { en: 'A photo we may pass on, with its credit, or `null`.', ar: 'صورة يحق لنا مشاركتها، مع نسبتها إلى صاحبها، أو `null`.' }, children: photoFields },
  { name: 'source', type: 'string', required: true, description: { en: '`osm`, `overture` or `wikidata`: which `attribution` line it belongs to.', ar: '`osm` أو `overture` أو `wikidata`: أي سطر من `attribution` ينتمي إليه.' } },
];

const attributionField: Field = {
  name: 'attribution',
  type: 'array',
  required: true,
  description: { en: 'The credit for each source among the mosques in this answer. Show it wherever you show the results.', ar: 'نسبة كل مصدر من مصادر المساجد في هذه الإجابة. اعرضها حيثما تعرض النتائج.' },
  children: [
    { name: 'source', type: 'string', required: true, description: { en: '`osm`, `overture` or `wikidata`.', ar: '`osm` أو `overture` أو `wikidata`.' } },
    { name: 'text', type: 'string', required: true, description: { en: 'Such as `© OpenStreetMap contributors`.', ar: 'مثل `© OpenStreetMap contributors`.' } },
    { name: 'licence', type: 'string', required: true, description: { en: 'Such as `ODbL 1.0`.', ar: 'مثل `ODbL 1.0`.' } },
    { name: 'licence_url', type: 'string', required: true, description: { en: 'Link the text to this.', ar: 'اربط النص بهذا الرابط.' } },
  ],
};
const photosField: Field = { name: 'photos', type: 'string', required: true, description: { en: 'A reminder of how photos must be credited.', ar: 'تذكير بطريقة نسبة الصور إلى أصحابها.' } };

const PHOTOS_NOTE = 'Show each photo with its credit: the author, the licence (linked to licence_url) and a link to source_page.';
const OSM_CREDIT = { source: 'osm', text: '© OpenStreetMap contributors', licence: 'ODbL 1.0', licence_url: 'https://opendatacommons.org/licenses/odbl/1-0/' };

const exampleMosque = {
  id: 'osm:way/150558747',
  name: 'East London Mosque',
  kind: 'mosque',
  location: { lat: 51.5175, lng: -0.0653 },
  address: '82-92 Whitechapel Rd',
  country: 'GB',
  photo: {
    url: 'https://photos.ratilquran.com/mosques/osm-way-150558747/1.webp',
    width: 800,
    height: 600,
    author: '…',
    licence: 'CC BY-SA 4.0',
    licence_url: 'https://creativecommons.org/licenses/by-sa/4.0',
    source_page: 'https://commons.wikimedia.org/wiki/File:…',
  },
  source: 'osm',
};

const problem = (slug: string, title: string, status: number, detail: string, param?: string) => ({
  type: `https://developers.ratilquran.com/docs/errors#${slug}`,
  title,
  status,
  detail,
  ...(param ? { param } : {}),
});

const unauthorized = problem('unauthorized', 'Missing or invalid API key', 401, 'This API key is not valid, or it has been revoked.');
const rateLimited = problem('rate-limited', 'Too many requests', 429, 'This account has made its 5000 requests for today (UTC), across all its keys. The count starts again at midnight UTC.');

export const ENDPOINTS: Endpoint[] = [
  {
    slug: 'nearby',
    title: { en: 'Nearby mosques', ar: 'المساجد القريبة' },
    method: 'GET',
    path: '/v1/mosques/nearby',
    summary: { en: 'Sunni mosques and prayer rooms within a radius of a point, closest first. Distances are worked out exactly from your point.', ar: 'مساجد أهل السنة والمصلّيات داخل نصف قطر حول نقطة، الأقرب أولًا. تُحسب المسافات بدقة من نقطتك.' },
    auth: true,
    queryParams: [
      { name: 'lat', type: 'number', required: true, description: { en: 'Latitude in degrees.', ar: 'خط العرض بالدرجات.' }, constraints: { en: '-90 to 90', ar: 'من -90 إلى 90' } },
      { name: 'lng', type: 'number', required: true, description: { en: 'Longitude in degrees.', ar: 'خط الطول بالدرجات.' }, constraints: { en: '-180 to 180', ar: 'من -180 إلى 180' } },
      { name: 'radius', type: 'number', description: { en: 'Metres from the point.', ar: 'بالمتر من النقطة.' }, constraints: { en: 'above 0, at most 15000 · default 3000', ar: 'أكبر من 0، وبحد أقصى 15000 · الافتراضي 3000' } },
      { name: 'limit', type: 'integer', description: { en: 'The most mosques to return.', ar: 'أكبر عدد من المساجد يُعاد.' }, constraints: { en: '1 to 50 · default 20', ar: 'من 1 إلى 50 · الافتراضي 20' } },
      { name: 'kind', type: 'string', description: { en: 'Only `mosque` or only `prayer_room`. Both when left out.', ar: '`mosque` فقط أو `prayer_room` فقط. يُعاد النوعان إن لم يُحدَّد.' }, constraints: { en: 'mosque | prayer_room', ar: 'mosque | prayer_room' } },
    ],
    fields: [
      {
        name: 'query',
        type: 'object',
        required: true,
        description: { en: 'Your search as understood, with the defaults filled in.', ar: 'بحثك كما فُهم، مع القيم الافتراضية.' },
        children: [
          { name: 'lat', type: 'number', required: true, description: { en: 'As sent.', ar: 'كما أُرسل.' } },
          { name: 'lng', type: 'number', required: true, description: { en: 'As sent.', ar: 'كما أُرسل.' } },
          { name: 'radius', type: 'number', required: true, description: { en: 'Metres.', ar: 'بالمتر.' } },
          { name: 'limit', type: 'integer', required: true, description: { en: 'The most returned.', ar: 'أكبر عدد يُعاد.' } },
          { name: 'kind', type: 'string | null', required: true, description: { en: '`null` for both kinds.', ar: '`null` للنوعين معًا.' } },
        ],
      },
      { name: 'mosques', type: 'array', required: true, description: { en: 'Closest first. Empty when there are none within the radius.', ar: 'الأقرب أولًا. فارغة إن لم يوجد شيء داخل نصف القطر.' }, children: mosqueFields(true) },
      attributionField,
      photosField,
    ],
    statuses: [
      { status: '200', description: { en: 'The mosques found (possibly none).', ar: 'المساجد التي وُجدت (وقد لا يوجد شيء).' } },
      { status: '400', description: { en: 'A parameter is missing or out of range; `param` names it.', ar: 'معامل مفقود أو خارج النطاق؛ ويذكر `param` اسمه.' } },
      { status: '401', description: { en: 'No key, or a wrong or revoked one.', ar: 'لا يوجد مفتاح، أو المفتاح خاطئ أو ملغى.' } },
      { status: '429', description: { en: 'Over the minute limit for your network address, or your account’s daily limit; see `Retry-After`.', ar: 'تجاوزت حد الدقيقة لعنوان شبكتك، أو الحد اليومي لحسابك؛ انظر `Retry-After`.' } },
      { status: '500', description: { en: 'Our fault; try again shortly.', ar: 'خطأ من جهتنا؛ حاول مجددًا بعد قليل.' } },
    ],
    examples: [
      {
        id: 'curl',
        label: 'curl',
        lang: 'sh',
        code: `curl -H "Authorization: Bearer ${KEY}" \\\n  "${SITE.api}/v1/mosques/nearby?lat=51.5155&lng=-0.0716&radius=3000&limit=10"`,
      },
      {
        id: 'js',
        label: 'JavaScript',
        lang: 'js',
        code: `const url = new URL('${SITE.api}/v1/mosques/nearby');
url.search = new URLSearchParams({ lat: '51.5155', lng: '-0.0716', radius: '3000', limit: '10' });

const res = await fetch(url, {
  headers: { Authorization: \`Bearer \${process.env.RATTIL_KEY}\` },
});
if (!res.ok) throw new Error((await res.json()).detail);

const { mosques, attribution } = await res.json();
for (const m of mosques) console.log(m.distance_m, 'm', m.name);`,
      },
      {
        id: 'python',
        label: 'Python',
        lang: 'python',
        code: `import os
import requests

res = requests.get(
    "${SITE.api}/v1/mosques/nearby",
    params={"lat": 51.5155, "lng": -0.0716, "radius": 3000, "limit": 10},
    headers={"Authorization": f"Bearer {os.environ['RATTIL_KEY']}"},
    timeout=10,
)
res.raise_for_status()

for m in res.json()["mosques"]:
    print(m["distance_m"], "m", m["name"])`,
      },
    ],
    responses: [
      {
        status: '200',
        description: 'OK',
        example: {
          query: { lat: 51.5155, lng: -0.0716, radius: 3000, limit: 10, kind: null },
          mosques: [
            {
              id: exampleMosque.id,
              name: exampleMosque.name,
              kind: exampleMosque.kind,
              location: exampleMosque.location,
              distance_m: 489,
              address: exampleMosque.address,
              country: exampleMosque.country,
              photo: exampleMosque.photo,
              source: exampleMosque.source,
            },
          ],
          attribution: [OSM_CREDIT],
          photos: PHOTOS_NOTE,
        },
      },
      { status: '400', description: 'Bad request', example: problem('bad-request', 'Bad request', 400, 'radius must be a number of metres above 0 and at most 15000.', 'radius') },
      { status: '401', description: 'Unauthorized', example: unauthorized },
      { status: '429', description: 'Too many requests', example: rateLimited },
    ],
    notes: [
      { en: 'A radius of a few kilometres is plenty in a city; in the countryside, widen it. Asking for a smaller radius is faster.', ar: 'نصف قطر من بضعة كيلومترات يكفي في المدينة؛ أما في الريف فوسّعه. وكلما صغُر نصف القطر كان الطلب أسرع.' },
      { en: 'The answer is exact, not approximate: every mosque within the radius is considered, then the closest `limit` are returned.', ar: 'الإجابة دقيقة لا تقريبية: نأخذ في الحسبان كل مسجد داخل نصف القطر، ثم نعيد أقرب `limit` منها.' },
    ],
  },
  {
    slug: 'mosque',
    title: { en: 'One mosque', ar: 'مسجد واحد' },
    method: 'GET',
    path: '/v1/mosques/{id}',
    summary: { en: 'One mosque by its id, as returned by Nearby mosques. Useful to refresh a mosque you saved.', ar: 'مسجد واحد بمعرّفه، كما يعيده طلب المساجد القريبة. مفيد لتحديث بيانات مسجد حفظته.' },
    auth: true,
    pathParams: [
      {
        name: 'id',
        type: 'string',
        required: true,
        description: { en: 'The mosque’s `id`, such as `osm:way/150558747`. Send it as is, or URL-encoded (`osm%3Away%2F150558747`).', ar: 'قيمة `id` للمسجد، مثل `osm:way/150558747`. أرسلها كما هي، أو مرمّزة للعنوان (`osm%3Away%2F150558747`).' },
      },
    ],
    fields: [{ name: 'mosque', type: 'object', required: true, description: { en: 'The mosque. Same fields as in Nearby mosques, without `distance_m`.', ar: 'المسجد. الحقول نفسها كما في المساجد القريبة، من دون `distance_m`.' }, children: mosqueFields(false) }, attributionField, photosField],
    statuses: [
      { status: '200', description: { en: 'The mosque.', ar: 'المسجد.' } },
      { status: '401', description: { en: 'No key, or a wrong or revoked one.', ar: 'لا يوجد مفتاح، أو المفتاح خاطئ أو ملغى.' } },
      { status: '404', description: { en: 'No mosque has this id (or it is no longer listed).', ar: 'لا يوجد مسجد بهذا المعرّف (أو لم يعد مدرجًا).' } },
      { status: '429', description: { en: 'Over the minute limit for your network address, or your account’s daily limit; see `Retry-After`.', ar: 'تجاوزت حد الدقيقة لعنوان شبكتك، أو الحد اليومي لحسابك؛ انظر `Retry-After`.' } },
      { status: '500', description: { en: 'Our fault; try again shortly.', ar: 'خطأ من جهتنا؛ حاول مجددًا بعد قليل.' } },
    ],
    examples: [
      { id: 'curl', label: 'curl', lang: 'sh', code: `curl -H "Authorization: Bearer ${KEY}" \\\n  "${SITE.api}/v1/mosques/osm:way/150558747"` },
      {
        id: 'js',
        label: 'JavaScript',
        lang: 'js',
        code: `const id = 'osm:way/150558747';
const res = await fetch(\`${SITE.api}/v1/mosques/\${encodeURIComponent(id)}\`, {
  headers: { Authorization: \`Bearer \${process.env.RATTIL_KEY}\` },
});
if (res.status === 404) {
  // no longer listed: forget it
}
const { mosque, attribution } = await res.json();`,
      },
      {
        id: 'python',
        label: 'Python',
        lang: 'python',
        code: `import os
from urllib.parse import quote
import requests

mosque_id = "osm:way/150558747"
res = requests.get(
    f"${SITE.api}/v1/mosques/{quote(mosque_id, safe='')}",
    headers={"Authorization": f"Bearer {os.environ['RATTIL_KEY']}"},
    timeout=10,
)
res.raise_for_status()
print(res.json()["mosque"]["name"])`,
      },
    ],
    responses: [
      { status: '200', description: 'OK', example: { mosque: exampleMosque, attribution: [OSM_CREDIT], photos: PHOTOS_NOTE } },
      { status: '404', description: 'Not found', example: problem('not-found', 'Not found', 404, 'There is no mosque with the id "osm:way/1".') },
      { status: '401', description: 'Unauthorized', example: unauthorized },
    ],
  },
  {
    slug: 'health',
    title: { en: 'Health', ar: 'حالة الخدمة' },
    method: 'GET',
    path: '/v1/health',
    summary: { en: 'Whether the API is up. Needs no key and doesn’t count against your account’s daily limit.', ar: 'يبيّن هل الواجهة تعمل. لا يحتاج إلى مفتاح، ولا يُحسب من الحد اليومي لحسابك.' },
    auth: false,
    fields: [{ name: 'status', type: 'string', required: true, description: { en: '`ok` when the API is answering.', ar: '`ok` حين تستجيب الواجهة.' } }],
    statuses: [{ status: '200', description: { en: 'The API is up.', ar: 'الواجهة تعمل.' } }],
    examples: [
      { id: 'curl', label: 'curl', lang: 'sh', code: `curl "${SITE.api}/v1/health"` },
      { id: 'js', label: 'JavaScript', lang: 'js', code: `const res = await fetch('${SITE.api}/v1/health');\nconst { status } = await res.json(); // "ok"` },
      { id: 'python', label: 'Python', lang: 'python', code: `import requests\n\nprint(requests.get("${SITE.api}/v1/health", timeout=10).json()["status"])` },
    ],
    responses: [{ status: '200', description: 'OK', example: { status: 'ok' } }],
  },
];

export const endpoint = (slug: string) => ENDPOINTS.find((e) => e.slug === slug);
