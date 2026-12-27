// Tells the IndexNow search engines (Bing, Yandex, Naver, Seznam, Yep) about the site's main pages
// in every language: home, the Quran and each surah, each juz, the hadith collections and their
// books. Single verses and hadith are left to the sitemaps. Run after a deploy that adds or changes
// pages:  node scripts/indexnow.mjs
// The key is public by design: it's the name and content of public/<key>.txt, which proves the
// submitter controls the site.
import { readFileSync, readdirSync } from 'node:fs';

const HOST = 'ratilquran.com';
const root = new URL('..', import.meta.url).pathname;

const keyFile = readdirSync(`${root}public`).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) throw new Error('No IndexNow key file in public/');
const key = keyFile.slice(0, -4);

const config = readFileSync(`${root}lib/i18n/config.ts`, 'utf8');
const locales = JSON.parse(config.match(/LOCALES = (\[[^\]]+\])/)[1].replaceAll("'", '"'));
const { surahs } = JSON.parse(readFileSync(`${root}data/surahs.json`, 'utf8'));
const { collections } = JSON.parse(readFileSync(`${root}data/hadith/collections.json`, 'utf8'));

const everyLanguage = [
  '/',
  '/quran',
  '/juz',
  '/hadith',
  ...surahs.map((s) => `/quran/${s.slug}`),
  ...Array.from({ length: 30 }, (_, i) => `/juz/${i + 1}`),
  ...collections.map((c) => `/hadith/${c.slug}`),
  ...collections.filter((c) => c.books.length > 1).flatMap((c) => c.books.map((b) => `/hadith/${c.slug}/book/${b.n}`)),
];
const englishOnly = ['/tools', '/tools/qibla', '/tools/tasbih', '/tools/hijri', '/tools/zakat', '/tools/khatmah', '/prayer-times', '/sources', '/privacy', '/support'];

const urls = [
  ...locales.flatMap((l) => everyLanguage.map((p) => (l === 'en' ? p : `/${l}${p === '/' ? '' : p}`))),
  ...englishOnly,
].map((p) => `https://${HOST}${p}`);

// At most 10,000 URLs per request.
for (let i = 0; i < urls.length; i += 10000) {
  const urlList = urls.slice(i, i + 10000);
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${keyFile}`, urlList }),
  });
  console.log(`IndexNow: ${urlList.length} URLs, ${res.status} ${res.statusText}`);
  if (!res.ok) console.log(await res.text());
}
