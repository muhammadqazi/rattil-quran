// Builds the site's hadith data from the open Hadith API (fawazahmed0/hadith-api), the same
// collections the app reads:
//   data/hadith/collections.json   the ten collections with their books
//   data/hadith/<key>/<book>.json  every hadith of a book: Arabic, English, grades, citation
// Both data folders are git-ignored.
// Run: node scripts/build-hadith.mjs   (runs before every `next build`)
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
// The editions are downloaded once and kept: locally in data-src/hadith, and on Vercel in
// .next/cache, the folder Vercel carries from one build to the next, so deploys don't fetch them again.
const src = process.env.VERCEL ? join(root, '.next', 'cache', 'hadith-src') : join(root, 'data-src', 'hadith');
const out = join(root, 'data', 'hadith');
mkdirSync(src, { recursive: true });

/** key in the dataset, URL slug, name, Arabic name, compiler and the year (AH) he died, and whether it is a Sahih. */
const COLLECTIONS = [
  ['bukhari', 'bukhari', 'Sahih al-Bukhari', 'صحيح البخاري', 'Imam Muhammad ibn Isma‘il al-Bukhari', 256, true],
  ['muslim', 'muslim', 'Sahih Muslim', 'صحيح مسلم', 'Imam Muslim ibn al-Hajjaj', 261, true],
  ['abudawud', 'abu-dawud', 'Sunan Abi Dawud', 'سنن أبي داود', 'Imam Abu Dawud al-Sijistani', 275],
  ['tirmidhi', 'tirmidhi', 'Jami‘ at-Tirmidhi', 'جامع الترمذي', 'Imam Abu ‘Isa al-Tirmidhi', 279],
  ['nasai', 'nasai', 'Sunan an-Nasa’i', 'سنن النسائي', 'Imam Ahmad ibn Shu‘ayb al-Nasa’i', 303],
  ['ibnmajah', 'ibn-majah', 'Sunan Ibn Majah', 'سنن ابن ماجه', 'Imam Muhammad ibn Yazid Ibn Majah', 273],
  ['malik', 'malik', 'Muwatta Malik', 'موطأ مالك', 'Imam Malik ibn Anas', 179],
  ['nawawi', 'nawawi-40', 'The Forty Hadith of an-Nawawi', 'الأربعون النووية', 'Imam Yahya ibn Sharaf al-Nawawi', 676],
  ['qudsi', 'qudsi-40', 'Forty Hadith Qudsi', 'الأربعون القدسية', '', 0],
  ['dehlawi', 'dehlawi-40', 'The Forty Hadith of Shah Waliullah', 'الأربعون لشاه ولي الله الدهلوي', 'Shah Waliullah al-Dehlawi', 1176],
];

async function edition(name) {
  const file = join(src, `${name}.json`);
  if (existsSync(file)) {
    const text = readFileSync(file, 'utf8');
    if (text.startsWith('{')) return JSON.parse(text);
  }
  // jsDelivr first; GitHub directly when the CDN refuses (it does for the largest files).
  for (const url of [
    `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${name}.min.json`,
    `https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/${name}.min.json`,
  ]) {
    const res = await fetch(url).catch(() => null);
    const text = res?.ok ? await res.text() : '';
    if (text.startsWith('{')) {
      writeFileSync(file, text);
      console.log(`downloaded ${name}`);
      return JSON.parse(text);
    }
  }
  throw new Error(`Could not download ${name}`);
}

/** "162.03" → "162c": the standard number, with a letter for each report grouped under it (as the app does). */
function citation(arabic, fallback) {
  const a = Number(arabic);
  if (arabic === undefined || arabic === '' || Number.isNaN(a)) return String(fallback);
  const whole = Math.floor(a);
  const part = Math.round((a - whole) * 100);
  return part ? `${whole}${String.fromCharCode(96 + part)}` : String(whole);
}

const missingNumber = (arabic) => arabic === undefined || arabic === '' || Number.isNaN(Number(arabic));

/**
 * Collections whose page addresses use the standard number (ref) instead of the dataset's running
 * number. In Sahih Muslim the two differ for almost every hadith, so /hadith/muslim/810 has to be
 * Muslim 810. In the others every whole-numbered hadith already has its standard number as n.
 */
const BY_REF = new Set(['muslim']);

const tidy = (s) => (s ?? '').replace(/\s+/g, ' ').trim();

/** Site languages with hadith translations in the dataset, and the dataset's code for each. */
const LANGS = { bn: 'ben', fr: 'fra', id: 'ind', ru: 'rus', tr: 'tur', ur: 'urd' };
const editions = await (async () => {
  const file = join(src, 'editions.json');
  if (!existsSync(file)) {
    const res = await fetch('https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions.json');
    writeFileSync(file, await res.text());
  }
  return JSON.parse(readFileSync(file, 'utf8'));
})();
const has = (key, code) => editions[key]?.collection.some((e) => e.name === `${code}-${key}`);

const index = [];
for (const [key, slug, name, nameAr, compiler, died, sahih] of COLLECTIONS) {
  const [en, ar] = await Promise.all([edition(`eng-${key}`), edition(`ara-${key}`)]);
  const arabic = new Map(ar.hadiths.map((h) => [h.hadithnumber, tidy(h.text)]));
  const titles = en.metadata.sections;
  // Each book is a run of hadith numbers (the dataset's per-hadith book field is unreliable).
  const ranges = Object.entries(en.metadata.section_details)
    .map(([n, d]) => ({ n: Number(n), first: d.hadithnumber_first, last: d.hadithnumber_last }))
    .filter((r) => r.first > 0 && r.last >= r.first);
  const bookOf = (num) => ranges.find((r) => num >= r.first && num <= r.last)?.n;
  const books = new Map();
  let loose = 0;
  for (const h of en.hadiths) {
    const item = {
      n: h.hadithnumber,
      ref: citation(h.arabicnumber, h.hadithnumber),
      // No standard number in the dataset: the ref above is only the running number standing in.
      ...(missingNumber(h.arabicnumber) ? { noRef: true } : {}),
      ar: arabic.get(h.hadithnumber) || '',
      en: tidy(h.text),
      grades: (h.grades ?? []).map((g) => ({ by: g.name, grade: g.grade })),
    };
    if (!item.ar && !item.en) continue;
    const book = bookOf(h.hadithnumber);
    if (book === undefined) {
      loose++;
      continue;
    }
    if (!books.has(book)) books.set(book, []);
    books.get(book).push(item);
  }
  rmSync(join(out, slug), { recursive: true, force: true });
  mkdirSync(join(out, slug), { recursive: true });
  const sections = [];
  for (const [n, items] of [...books].sort((a, b) => a[0] - b[0])) {
    writeFileSync(join(out, slug, `${n}.json`), JSON.stringify(items));
    sections.push({
      n,
      title: tidy(titles[String(n)]) || (n === 0 ? 'Introduction' : name),
      count: items.length,
      first: items[0].ref,
      last: items.at(-1).ref,
      firstN: items[0].n,
      lastN: items.at(-1).n,
    });
  }
  // Translations: one file per book and language, the text keyed by hadith number; English fills any gap.
  const languages = [];
  for (const [lang, code] of Object.entries(LANGS)) {
    if (!has(key, code)) continue;
    const tr = await edition(`${code}-${key}`);
    const text = new Map(tr.hadiths.map((h) => [h.hadithnumber, tidy(h.text)]));
    for (const [n, items] of books) {
      const out_ = {};
      for (const h of items) if (text.get(h.n)) out_[h.n] = text.get(h.n);
      writeFileSync(join(out, slug, `${n}.${lang}.json`), JSON.stringify(out_));
    }
    languages.push(lang);
  }
  // Standard number → running number, for collections addressed by ref. Only real standard numbers:
  // a hadith without one (noRef) has no page of its own, so no running number poses as a citation.
  if (BY_REF.has(slug)) {
    const refs = {};
    for (const items of books.values()) for (const h of items) if (!h.noRef && !(h.ref in refs)) refs[h.ref] = h.n;
    writeFileSync(join(out, slug, 'refs.json'), JSON.stringify(refs));
  }
  const total = sections.reduce((t, s) => t + s.count, 0);
  index.push({ key, slug, name, nameAr, compiler, died, sahih: Boolean(sahih), urlBy: BY_REF.has(slug) ? 'ref' : 'n', total, languages, books: sections });
  console.log(`${name}: ${total} hadith in ${sections.length} books${loose ? `, ${loose} outside any book left out` : ''}; also in ${languages.join(', ') || 'no other language'}`);
}

writeFileSync(
  join(out, 'collections.json'),
  JSON.stringify({
    notice:
      'Hadith texts from the open Hadith API (github.com/fawazahmed0/hadith-api). Arabic: the classical texts. ' +
      'English translations and grades as published there.',
    collections: index,
  }),
);
