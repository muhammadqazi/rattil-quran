// Builds the offline Quran database bundled with the app: assets/db/quran.db
//
//   node scripts/build-quran-db.mjs
//
// Sources: Quran.com API v4 (Madinah mushaf page layout with KFGQPC V2 glyph codes, chapters,
// Pickthall translation id 19) and the KFGQPC surah header font (via scripts/lib/surah-headers).
// API responses are cached in scripts/.cache so re-runs are fast and offline.
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';

import { normalizeArabic } from './lib/arabic-normalize.mjs';
import { createSurahHeaderBuilder } from './lib/surah-headers.mjs';

const API = 'https://api.quran.com/api/v4';
const CACHE = 'scripts/.cache';
const OUT = 'assets/db/quran.db';
const TRANSLATION_ID = 19; // M. Pickthall (1930) — public domain
const PAGES = 604;
const CONCURRENCY = 6;

// ---- Fetching ---------------------------------------------------------------------------------
await mkdir(CACHE, { recursive: true });

async function fetchJson(url) {
  const file = `${CACHE}/${createHash('sha1').update(url).digest('hex')}.json`;
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      await writeFile(file, JSON.stringify(json));
      return json;
    } catch (err) {
      if (attempt >= 5) throw new Error(`${url}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt));
    }
  }
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i], i);
      }
    }),
  );
  return results;
}

const chapters = (await fetchJson(`${API}/chapters`)).chapters;

// Search runs over the standard (imla'i) spelling people type, with diacritics removed.
const imlaei = new Map(
  (await fetchJson(`${API}/quran/verses/imlaei`)).verses.map((v) => [v.verse_key, normalizeArabic(v.text_imlaei)]),
);
const searchText = (key) => {
  const text = imlaei.get(key);
  if (!text) throw new Error(`No search text for ${key}`);
  return text;
};

async function fetchPage(page) {
  const verses = [];
  for (let k = 1; ; k++) {
    const url =
      `${API}/verses/by_page/${page}?words=true&per_page=50&page=${k}` +
      `&word_fields=code_v2,line_number,text_uthmani&fields=text_uthmani&translations=${TRANSLATION_ID}`;
    const json = await fetchJson(url);
    verses.push(...json.verses);
    if (!json.pagination?.next_page) break;
  }
  return verses;
}

let done = 0;
const pages = await mapLimit(
  Array.from({ length: PAGES }, (_, i) => i + 1),
  CONCURRENCY,
  async (page) => {
    const verses = await fetchPage(page);
    if (++done % 50 === 0) console.log(`  fetched ${done}/${PAGES} pages`);
    return { page, verses };
  },
);

// ---- Page layout: text lines + inferred surah-header / basmala lines ---------------------------
const clean = (html) => html.replace(/<sup[^>]*>.*?<\/sup>/g, '').replace(/<[^>]+>/g, '').trim();
const chapterBy = new Map(chapters.map((c) => [c.id, c]));

// A verse can straddle a page break, so a page's response may include words that physically sit
// on the neighbouring page. De-duplicate verses, then place every word on its own page_number.
const verseByKey = new Map();
for (const { verses } of pages) for (const v of verses) if (!verseByKey.has(v.verse_key)) verseByKey.set(v.verse_key, v);
const orderedVerses = [...verseByKey.values()].sort((a, b) => a.id - b.id);

const layout = Array.from({ length: PAGES }, (_, i) => ({
  page: i + 1,
  verses: [], // verses whose first word is on this page
  lineWords: new Map(),
  surahStarts: [],
}));
for (const v of orderedVerses) {
  const [surah, ayah] = v.verse_key.split(':').map(Number);
  const firstWord = v.words.reduce((a, b) => (a.position < b.position ? a : b));
  layout[firstWord.page_number - 1].verses.push(v);
  if (ayah === 1) layout[firstWord.page_number - 1].surahStarts.push({ surah, line: firstWord.line_number });
  for (const w of v.words) {
    const page = layout[w.page_number - 1];
    if (!page.lineWords.has(w.line_number)) page.lineWords.set(w.line_number, []);
    page.lineWords.get(w.line_number).push({ ...w, verse_key: v.verse_key });
  }
}
for (const p of layout) p.maxLine = p.page <= 2 ? Math.max(...p.lineWords.keys()) : 15;

const headerLines = []; // { page, line, type: 'surah'|'basmala', surah }
for (const [i, p] of layout.entries()) {
  const used = new Set();
  // Gaps immediately before a surah's first verse on the same page.
  for (const { surah, line } of p.surahStarts) {
    const needsBasmala = surah !== 1 && surah !== 9;
    const slots = needsBasmala ? 2 : 1;
    const free = [];
    for (let l = line - 1; l >= 1 && free.length < slots && !p.lineWords.has(l); l--) free.unshift(l);
    if (free.length === slots) {
      headerLines.push({ page: p.page, line: free[0], type: 'surah', surah });
      if (needsBasmala) headerLines.push({ page: p.page, line: free[1], type: 'basmala', surah });
      free.forEach((l) => used.add(l));
    } else if (free.length === 1 && needsBasmala) {
      // Header ended the previous page; only the basmala sits on this page.
      headerLines.push({ page: p.page, line: free[0], type: 'basmala', surah });
      used.add(free[0]);
      p.headerOnPrevious = surah;
    } else if (free.length === 0) {
      p.headerOnPrevious = surah;
    }
  }
  // Trailing gaps at the end of a page belong to a surah that starts on the next page.
  const nextPage = layout[i + 1];
  if (nextPage?.headerOnPrevious === undefined && nextPage) {
    // resolved in the second pass below
  }
  p.used = used;
}
// Second pass: assign trailing gaps for surahs whose header precedes their page.
for (const [i, p] of layout.entries()) {
  if (p.headerOnPrevious === undefined) continue;
  const prev = layout[i - 1];
  const surah = p.headerOnPrevious;
  const basmalaHere = headerLines.some((h) => h.page === p.page && h.surah === surah && h.type === 'basmala');
  const trailing = [];
  for (let l = prev.maxLine; l >= 1 && !prev.lineWords.has(l) && !prev.used.has(l); l--) trailing.unshift(l);
  const needsBasmala = surah !== 9 && !basmalaHere;
  const slots = needsBasmala ? 2 : 1;
  if (trailing.length < slots) throw new Error(`No room for surah ${surah} header before page ${p.page}`);
  const start = trailing.length - slots;
  headerLines.push({ page: prev.page, line: trailing[start], type: 'surah', surah });
  if (needsBasmala) headerLines.push({ page: prev.page, line: trailing[start + 1], type: 'basmala', surah });
}

// ---- Validate -----------------------------------------------------------------------------------
const allVerses = orderedVerses;
const surahHeaders = headerLines.filter((h) => h.type === 'surah');
const basmalas = headerLines.filter((h) => h.type === 'basmala');
const checks = [
  ['chapters', chapters.length, 114],
  ['verses', allVerses.length, 6236],
  ['surah headers', new Set(surahHeaders.map((h) => h.surah)).size, 114],
  ['basmala lines', basmalas.length, 112],
];
for (const [name, got, want] of checks) {
  if (got !== want) throw new Error(`Validation failed: ${name} = ${got}, expected ${want}`);
  console.log(`  ✓ ${name}: ${got}`);
}
for (const p of layout) {
  const lines = new Set([...p.lineWords.keys(), ...headerLines.filter((h) => h.page === p.page).map((h) => h.line)]);
  for (let l = 1; l <= p.maxLine; l++) {
    if (!lines.has(l)) throw new Error(`Page ${p.page} line ${l} is empty and unaccounted for`);
  }
}
console.log('  ✓ every page line is text, a surah header or a basmala');

// ---- Write the database -------------------------------------------------------------------------
await mkdir('assets/db', { recursive: true });
await rm(OUT, { force: true });
const db = new DatabaseSync(OUT);
db.exec(`
  PRAGMA journal_mode = OFF;
  CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE surahs (
    number INTEGER PRIMARY KEY, name TEXT NOT NULL, name_arabic TEXT NOT NULL, meaning TEXT NOT NULL,
    revelation TEXT NOT NULL, verses INTEGER NOT NULL, page_start INTEGER NOT NULL, page_end INTEGER NOT NULL
  );
  CREATE TABLE pages (page INTEGER PRIMARY KEY, juz INTEGER NOT NULL, hizb INTEGER NOT NULL, rub INTEGER NOT NULL,
    first_verse TEXT NOT NULL, last_verse TEXT NOT NULL, line_count INTEGER NOT NULL);
  CREATE TABLE lines (page INTEGER NOT NULL, line INTEGER NOT NULL, type TEXT NOT NULL, surah INTEGER,
    PRIMARY KEY (page, line));
  CREATE TABLE words (seq INTEGER PRIMARY KEY, page INTEGER NOT NULL, line INTEGER NOT NULL, position INTEGER NOT NULL,
    verse_key TEXT NOT NULL, code TEXT NOT NULL, is_end INTEGER NOT NULL, text TEXT);
  CREATE INDEX words_page ON words (page, line, seq);
  CREATE TABLE verses (key TEXT PRIMARY KEY, surah INTEGER NOT NULL, ayah INTEGER NOT NULL, page INTEGER NOT NULL,
    juz INTEGER NOT NULL, hizb INTEGER NOT NULL, rub INTEGER NOT NULL, sajdah INTEGER, text TEXT NOT NULL,
    text_search TEXT NOT NULL);
  CREATE INDEX verses_page ON verses (page);
  CREATE TABLE translations (translation INTEGER NOT NULL, verse_key TEXT NOT NULL, text TEXT NOT NULL,
    PRIMARY KEY (translation, verse_key));
  CREATE TABLE surah_headers (surah INTEGER PRIMARY KEY, view_box TEXT NOT NULL, frame TEXT NOT NULL, name TEXT NOT NULL);
`);

db.exec('BEGIN');
const insert = (sql) => db.prepare(sql);
const qMeta = insert('INSERT INTO meta VALUES (?, ?)');
qMeta.run('version', '1');
qMeta.run('built_at', new Date().toISOString());
qMeta.run('source', 'Quran.com API v4; KFGQPC V2 page layout; translation 19 (Pickthall)');

const qSurah = insert('INSERT INTO surahs VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
for (const c of chapters) {
  qSurah.run(c.id, c.name_simple, c.name_arabic, c.translated_name.name, c.revelation_place, c.verses_count, c.pages[0], c.pages[1]);
}

const qPage = insert('INSERT INTO pages VALUES (?, ?, ?, ?, ?, ?, ?)');
const qLine = insert('INSERT INTO lines VALUES (?, ?, ?, ?)');
const qWord = insert('INSERT INTO words VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
// `seq` is the word's place in reading order across the whole mushaf (verse order, then position).
const seqOf = new Map();
{
  let n = 0;
  for (const v of orderedVerses) for (const w of [...v.words].sort((a, b) => a.position - b.position)) seqOf.set(`${v.verse_key}#${w.position}`, ++n);
}
const qVerse = insert('INSERT INTO verses VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
const qTr = insert('INSERT INTO translations VALUES (?, ?, ?)');

for (const p of layout) {
  const pageWords = [...p.lineWords.entries()].sort((a, b) => a[0] - b[0]).flatMap(([, ws]) => ws);
  const firstKey = pageWords[0].verse_key, lastKey = pageWords.at(-1).verse_key;
  const first = verseByKey.get(firstKey);
  qPage.run(p.page, first.juz_number, first.hizb_number, first.rub_el_hizb_number, firstKey, lastKey, p.maxLine);
  for (const h of headerLines.filter((x) => x.page === p.page)) qLine.run(p.page, h.line, h.type, h.surah);
  for (const line of [...p.lineWords.keys()].sort((a, b) => a - b)) qLine.run(p.page, line, 'text', null);
  for (const v of p.verses) {
    const [surah, ayah] = v.verse_key.split(':').map(Number);
    qVerse.run(v.verse_key, surah, ayah, p.page, v.juz_number, v.hizb_number, v.rub_el_hizb_number, v.sajdah_number ?? null, v.text_uthmani, searchText(v.verse_key));
    const tr = v.translations?.find((t) => t.resource_id === TRANSLATION_ID);
    if (tr) qTr.run(TRANSLATION_ID, v.verse_key, clean(tr.text));
  }
  for (const [line, ws] of p.lineWords) {
    for (const w of ws) {
      qWord.run(seqOf.get(`${w.verse_key}#${w.position}`), p.page, line, w.position, w.verse_key, w.code_v2, w.char_type_name === 'end' ? 1 : 0, w.text_uthmani ?? null);
    }
  }
}

const buildHeader = await createSurahHeaderBuilder();
const qHeader = insert('INSERT INTO surah_headers VALUES (?, ?, ?, ?)');
for (let n = 1; n <= 114; n++) {
  const art = buildHeader(n);
  qHeader.run(n, art.viewBox.join(' '), art.frame, art.name);
}
db.exec('COMMIT');
db.exec('VACUUM');

const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
console.log(
  `Wrote ${OUT}: ${count('surahs')} surahs, ${count('pages')} pages, ${count('lines')} lines, ` +
    `${count('words')} words, ${count('verses')} verses, ${count('translations')} translations, ` +
    `${count('surah_headers')} headers`,
);
db.close();
void chapterBy;
