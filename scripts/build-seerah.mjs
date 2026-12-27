// Builds the Seerah section (assets/data/seerah.json) from content/seerah, His way (content/sunnah)
// and the Ramadan module's words (content/ramadan → assets/data/ramadan.json):
//   - timeline.yaml: every node on the timeline, its place, threads and sources
//   - episodes/<id>.md: the episode for a node, in our own words, with {{q:..}} verse and
//     {{h:..}} hadith blocks
// Nothing is taken on trust: every verse must exist in the bundled Quran database, and every
// hadith excerpt must be found in that hadith's Arabic text (fawazahmed0/hadith-api). Hadith
// are cited by their standard number (as on sunnah.com) and mapped to the app's own index.
// Unreviewed content builds with a draft flag; `--release` refuses to build until everything
// is approved.
//   npm run build:seerah [-- --release]
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { parse as parseYaml } from 'yaml';

const RELEASE = process.argv.includes('--release');
const CONTENT = 'content/seerah';
const CACHE = 'scripts/.cache';
const HADITH_BASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';
await mkdir(CACHE, { recursive: true });

const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);

async function fetchJson(url) {
  const file = `${CACHE}/${createHash('sha1').update(url).digest('hex')}.json`;
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    try {
      // curl rather than fetch: some hosts stall Node's fetch on this network.
      const raw = execFileSync('curl', ['-sSfL', '-m', '300', '-A', 'RattilQuranContentBuild/1.0 (seerah source check)', url], { maxBuffer: 256 * 1024 * 1024 }).toString('utf8');
      await writeFile(file, raw);
      return JSON.parse(raw);
    } catch (err) {
      if (attempt >= 4) throw err;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

// ---- Quran: verse references -----------------------------------------------------------------

const quran = new DatabaseSync('assets/db/quran.db', { readOnly: true });
const ayahCount = new Map(
  quran.prepare('SELECT surah, MAX(ayah) AS n FROM verses GROUP BY surah').all().map((r) => [r.surah, r.n]),
);

/** "96:1-3" → { from: "96:1", to: "96:3", label: "96:1–3" }, or null if any verse doesn't exist. */
function parseVerses(ref) {
  const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(String(ref));
  if (!m) return null;
  const surah = Number(m[1]);
  const first = Number(m[2]);
  const last = m[3] ? Number(m[3]) : first;
  const count = ayahCount.get(surah);
  if (!count || first < 1 || last < first || last > count) return null;
  return { from: `${surah}:${first}`, to: `${surah}:${last}`, label: first === last ? `${surah}:${first}` : `${surah}:${first}–${last}` };
}

// ---- Hadith: references checked against the Arabic text ----------------------------------------

const collections = JSON.parse(await readFile('assets/data/hadith.json', 'utf8'));
const editions = new Map();

async function edition(key) {
  if (!editions.has(key)) editions.set(key, (await fetchJson(`${HADITH_BASE}/ara-${key}.min.json`)).hadiths);
  return editions.get(key);
}

// Diacritics, tatweel, bidi marks and punctuation are ignored when matching an excerpt.
const IGNORED = /[ؐ-ًؚ-ٰٟۖ-ۭـ‎‏؜.,،؛:!?؟"“”'«»(){}[\]\-–—*]/;

/** Text without ignored characters (spaces collapsed), and where each kept character came from. */
function normalise(text) {
  let out = '';
  const from = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (IGNORED.test(ch)) continue;
    if (/\s/.test(ch)) {
      if (out.length && out[out.length - 1] !== ' ') {
        out += ' ';
        from.push(i);
      }
      continue;
    }
    out += ch;
    from.push(i);
  }
  return { text: out.trim(), from };
}

/** The excerpt as it appears in the source (with its diacritics), or null if it isn't there. */
function findExcerpt(source, excerpt) {
  const src = normalise(source);
  const needle = normalise(excerpt).text;
  const at = src.text.indexOf(needle);
  if (!needle || at < 0) return null;
  let end = src.from[at + needle.length - 1] + 1;
  // Keep the last letter's diacritics.
  while (end < source.length && /[ً-ٰٟ]/.test(source[end])) end++;
  return source
    .slice(src.from[at], end)
    // The cards add their own « »; quote marks inside an excerpt would only stray.
    .replace(/[«»]/g, '')
    .replace(/[‎‏؜]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function resolveHadith(where, ref, excerpt, grade) {
  const m = /^([a-z]+):(\d+)$/.exec(String(ref));
  const collection = m && collections.find((c) => c.key === m[1]);
  if (!collection) return fail(where, `unknown hadith reference "${ref}"`);
  if (!excerpt) return fail(where, `${ref} needs an Arabic excerpt to check against`);
  const number = Number(m[2]);
  const candidates = (await edition(collection.key)).filter(
    (h) => h.arabicnumber !== undefined && Math.floor(Number(h.arabicnumber)) === number,
  );
  if (!candidates.length) return fail(where, `${ref} not found in ara-${collection.key}`);
  for (const h of candidates) {
    const arabic = findExcerpt(h.text, excerpt);
    if (!arabic) continue;
    const index = h.hadithnumber;
    const book = collection.sections.find((s) => index >= s.first && index <= s.last)?.n;
    const sahihCollection = collection.key === 'bukhari' || collection.key === 'muslim';
    // Outside the two Sahihs the grade comes from the data's own gradings (al-Albani's where
    // given), never from memory, and anything graded weak or worse is refused.
    if (!sahihCollection) {
      const grades = h.grades ?? [];
      const g = grades.find((x) => /albani/i.test(x.name)) ?? grades[0];
      if (!g) return fail(where, `${ref} has no grading in the data, so it can't be used`);
      if (!/sahih|hasan/i.test(g.grade) || /da.?if|daeef|weak|mawdu|munkar|shadh/i.test(g.grade)) {
        return fail(where, `${ref} is graded "${g.grade}" (${g.name}), not sahih or hasan`);
      }
      grade = `${g.grade.replace(/\s*\(.*\)$/, '')} (${g.name.replace('Al-Albani', 'al-Albani')})`;
    }
    // The exact citation: Muslim groups several reports under one number (162a, 162b, …).
    const part = Math.round((Number(h.arabicnumber) - number) * 100);
    const cite = part ? `${number}${String.fromCharCode(96 + part)}` : String(number);
    return { collection: collection.key, name: collection.name, number, cite, index, book, grade: grade ?? 'Sahih', arabic };
  }
  return fail(where, `the excerpt was not found in ${ref}: "${excerpt}"`);
}

// ---- Classical books: seerah reports checked against the book's text ---------------------------

// books.yaml plus any books-*.yaml (so several drafts can add books without editing one file).
const books = {};
for (const f of (await readdir(CONTENT)).filter((f) => /^books(-.*)?\.ya?ml$/.test(f)).sort()) {
  Object.assign(books, parseYaml(await readFile(`${CONTENT}/${f}`, 'utf8')) ?? {});
}
const bookTexts = new Map();

async function bookText(id) {
  if (!bookTexts.has(id)) {
    const url = `https://ar.wikisource.org/w/index.php?title=${encodeURIComponent(books[id].wikisource)}&action=raw`;
    const file = `${CACHE}/${createHash('sha1').update(url).digest('hex')}.txt`;
    if (!existsSync(file)) {
      // Wikimedia asks for a descriptive user agent, and rate-limits bursts: retry with backoff.
      for (let attempt = 1; ; attempt++) {
        try {
          const raw = execFileSync('curl', ['-sSfL', '-m', '120', '-A', 'RattilQuranContentBuild/1.0 (seerah source check)', url], {
            maxBuffer: 64 * 1024 * 1024,
          }).toString('utf8');
          await writeFile(file, raw);
          break;
        } catch (err) {
          if (attempt >= 5) throw err;
          await new Promise((r) => setTimeout(r, 3000 * attempt));
        }
      }
    }
    bookTexts.set(id, await readFile(file, 'utf8'));
  }
  return bookTexts.get(id);
}

/** A report from a classical book: its Arabic must be found in that book's text. */
async function resolveReport(where, r) {
  if (!r?.book || !books[r.book]) return fail(where, `unknown book "${r?.book}" (add it to books.yaml)`);
  if (!r.excerpt || !r.meaning || !r.grading) return fail(where, 'a report needs an excerpt, its meaning and a grading note');
  const arabic = findExcerpt(await bookText(r.book), r.excerpt);
  if (!arabic) return fail(where, `the excerpt was not found in ${books[r.book].name}: "${r.excerpt}"`);
  bookSourced.push(`${where}: ${books[r.book].name} (report shown with its grading)`);
  return { book: books[r.book].name, arabic, meaning: r.meaning, grading: r.grading };
}

// ---- Tafsir: a verse tied to an event by the commentators, checked against their text ----------

// Quran.com tafsir ids for the commentaries we cite.
const TAFSIRS = {
  'ibn-kathir': { id: 14, name: 'Tafsir Ibn Kathir' },
  tabari: { id: 15, name: 'Tafsir al-Tabari' },
  qurtubi: { id: 90, name: 'Tafsir al-Qurtubi' },
  baghawi: { id: 94, name: 'Tafsir al-Baghawi' },
};

async function tafsirText(key, ayah) {
  const url = `https://api.quran.com/api/v4/tafsirs/${TAFSIRS[key].id}/by_ayah/${ayah}`;
  const json = await fetchJson(url);
  return String(json?.tafsir?.text ?? '').replace(/<[^>]+>/g, ' ');
}

/** A verse the tafsir connects to this event: the excerpt must be in that verse's commentary. */
async function resolveTafsir(where, s) {
  if (!TAFSIRS[s.tafsir]) return fail(where, `unknown tafsir "${s.tafsir}" (one of ${Object.keys(TAFSIRS).join(', ')})`);
  const verses = parseVerses(s.ayah);
  if (!verses) return fail(where, `verse ${s.ayah} doesn't exist`);
  if (!s.excerpt) return fail(where, 'a tafsir source needs an Arabic excerpt');
  const arabic = findExcerpt(await tafsirText(s.tafsir, verses.from), s.excerpt);
  if (!arabic) return fail(where, `the excerpt was not found in ${TAFSIRS[s.tafsir].name} on ${verses.label}: "${s.excerpt}"`);
  return { type: 'tafsir', tafsir: TAFSIRS[s.tafsir].name, ...verses, arabic };
}

async function resolveSources(where, sources) {
  if (!Array.isArray(sources) || !sources.length) {
    fail(where, 'has no sources');
    return [];
  }
  const out = [];
  for (const s of sources) {
    if (s.quran) {
      const verses = parseVerses(s.quran);
      if (!verses) fail(where, `verse ${s.quran} doesn't exist`);
      else out.push({ type: 'quran', ...verses });
    } else if (s.hadith) {
      const h = await resolveHadith(where, s.hadith, s.excerpt, s.grade);
      if (h) out.push({ type: 'hadith', ...h });
    } else if (s.tafsir) {
      const t = await resolveTafsir(where, s);
      if (t) out.push(t);
    } else if (s.book) {
      out.push({ type: 'book', book: s.book, note: s.note ?? null });
      bookSourced.push(`${where}: ${s.book}${s.note ? ` (${s.note})` : ''}`);
    } else {
      fail(where, `unknown source ${JSON.stringify(s)}`);
    }
  }
  return out;
}
const bookSourced = [];

// ---- Timeline --------------------------------------------------------------------------------

const timeline = parseYaml(await readFile(`${CONTENT}/timeline.yaml`, 'utf8'));
const { periods, places, threads } = timeline;
const ids = new Set();
const drafts = [];
const isApproved = (review) => (typeof review === 'object' ? review?.status : review) === 'approved';

const episodeFiles = new Set(
  (await readdir(`${CONTENT}/episodes`)).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)),
);

const nodes = [];
for (const n of timeline.nodes) {
  const where = `timeline ${n.id ?? '(no id)'}`;
  if (!n.id || ids.has(n.id)) fail(where, 'needs a unique id');
  ids.add(n.id);
  if (!n.title) fail(where, 'needs a title');
  const draft = !isApproved(n.review);
  if (draft) drafts.push(where);
  const sources = await resolveSources(where, n.sources);
  if (n.kind === 'marker') {
    nodes.push({ id: n.id, kind: 'marker', title: n.title, sources, draft });
    continue;
  }
  if (!periods[n.period]) fail(where, `unknown period "${n.period}"`);
  if (!places[n.place]) fail(where, `unknown place "${n.place}"`);
  for (const p of n.route ?? []) if (!places[p]) fail(where, `unknown place "${p}" in route`);
  const verses = (n.verses ?? []).map((v) => parseVerses(v) ?? fail(where, `verse ${v} doesn't exist`)).filter(Boolean);
  nodes.push({
    id: n.id,
    kind: 'event',
    title: n.title,
    when: n.when ?? '',
    note: n.note ?? '',
    period: n.period,
    place: n.place,
    major: !!n.major,
    route: n.route ?? null,
    verses,
    sources,
    episode: episodeFiles.has(n.id),
    draft,
  });
}
for (const t of threads) {
  for (const id of [t.from, t.to, t.loop].filter(Boolean)) if (!ids.has(id)) fail(`thread ${t.id}`, `unknown node "${id}"`);
}

// ---- Episodes --------------------------------------------------------------------------------

const unplaced = [];
const BLOCK = /^\{\{(q|h|r):([^}]+)\}\}$/;
const episodes = {};
for (const id of [...episodeFiles].sort()) {
  const where = `episode ${id}`;
  // Drafted ahead of its timeline node (nodes are merged in with merge-seerah-nodes.mjs).
  if (!ids.has(id)) {
    unplaced.push(id);
    continue;
  }
  const raw = await readFile(`${CONTENT}/episodes/${id}.md`, 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!m) {
    fail(where, 'needs a front matter block');
    continue;
  }
  const meta = parseYaml(m[1]);
  const draft = !isApproved(meta.review);
  if (draft) drafts.push(where);
  const hadith = {};
  for (const [key, h] of Object.entries(meta.hadith ?? {})) {
    const resolved = await resolveHadith(`${where} hadith ${key}`, h.ref, h.excerpt, h.grade);
    if (!h.meaning) fail(`${where} hadith ${key}`, 'needs its meaning in our own words');
    if (resolved) hadith[key] = { ...resolved, meaning: h.meaning ?? '' };
  }
  const reports = {};
  for (const [key, r] of Object.entries(meta.reports ?? {})) {
    const resolved = await resolveReport(`${where} report ${key}`, r);
    if (resolved) reports[key] = resolved;
  }
  const extraSources = meta.sources ? await resolveSources(where, meta.sources) : [];
  const used = new Set();
  const blocks = [];
  for (const para of m[2].split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) {
    const b = BLOCK.exec(para);
    if (b?.[1] === 'q') {
      const verses = parseVerses(b[2]);
      if (verses) blocks.push({ type: 'verses', ...verses });
      else fail(where, `verse ${b[2]} doesn't exist`);
    } else if (b?.[1] === 'h') {
      if (!hadith[b[2]]) fail(where, `uses hadith "${b[2]}", which isn't defined (or didn't check out)`);
      else blocks.push({ type: 'hadith', ...hadith[b[2]] });
      used.add(b[2]);
    } else if (b?.[1] === 'r') {
      if (!reports[b[2]]) fail(where, `uses report "${b[2]}", which isn't defined (or didn't check out)`);
      else blocks.push({ type: 'report', ...reports[b[2]] });
      used.add(`r:${b[2]}`);
    } else if (para.includes('{{')) {
      fail(where, `a {{..}} block must be a paragraph of its own: "${para.slice(0, 60)}…"`);
    } else {
      blocks.push({ type: 'text', text: para.replace(/\s*\n\s*/g, ' ') });
    }
  }
  for (const key of Object.keys(meta.hadith ?? {})) if (!used.has(key)) fail(where, `hadith "${key}" is never used`);
  for (const key of Object.keys(meta.reports ?? {})) if (!used.has(`r:${key}`)) fail(where, `report "${key}" is never used`);
  episodes[id] = { title: meta.title, titleAr: meta.titleAr ?? null, blocks, sources: extraSources, draft };
}

// ---- Report and write ------------------------------------------------------------------------

// ---- His way: Sunnah cards -------------------------------------------------------------------

const SUNNAH_TOPICS = {
  daily: 'Daily life',
  worship: 'Worship',
  character: 'Character',
  people: 'With people',
  appearance: 'How he looked',
};
const sunnah = [];
const sunnahIds = new Set();
const sunnahTitles = new Map();
const sunnahDir = 'content/sunnah';
for (const topic of Object.keys(SUNNAH_TOPICS)) {
  const file = `${sunnahDir}/${topic}.yaml`;
  if (!existsSync(file)) continue;
  for (const c of parseYaml(await readFile(file, 'utf8')) ?? []) {
    const where = `sunnah ${c.id ?? '(no id)'}`;
    if (!c.id || sunnahIds.has(c.id)) fail(where, 'needs a unique id');
    sunnahIds.add(c.id);
    if (!c.title || !c.tryToday) fail(where, 'needs a title and a tryToday line');
    const key = String(c.title).toLowerCase();
    if (sunnahTitles.has(key)) fail(where, `repeats the card "${c.title}" (${sunnahTitles.get(key)})`);
    sunnahTitles.set(key, c.id);
    if (!Array.isArray(c.hadith) || !c.hadith.length) fail(where, 'needs at least one hadith');
    const hadith = [];
    for (const [i, h] of (c.hadith ?? []).entries()) {
      const resolved = await resolveHadith(`${where} hadith ${i + 1}`, h.ref, h.excerpt, h.grade);
      if (!h.meaning) fail(`${where} hadith ${i + 1}`, 'needs its meaning in our own words');
      if (resolved) hadith.push({ ...resolved, meaning: h.meaning ?? '' });
    }
    const draft = !isApproved(c.review);
    if (draft) drafts.push(where);
    sunnah.push({ id: c.id, topic, title: c.title, hadith, tryToday: c.tryToday, draft });
  }
}

// ---- Ramadan: a hadith a day, the du'as, the Sunnah of iftar, Seerah in 30 nights -----------

const ramadanFile = 'content/ramadan/guide.yaml';
let ramadan = null;
if (existsSync(ramadanFile)) {
  const r = parseYaml(await readFile(ramadanFile, 'utf8'));
  const checked = async (where, h) => {
    const resolved = await resolveHadith(where, h.ref, h.excerpt, h.grade);
    if (!h.meaning) fail(where, 'needs its meaning in our own words');
    return resolved ? { ...resolved, meaning: h.meaning ?? '' } : null;
  };
  const days = [];
  for (const [i, d] of (r.days ?? []).entries()) {
    const where = `ramadan day ${i + 1}`;
    if (!d.title) fail(where, 'needs a title');
    const hadith = await checked(where, d);
    const draft = !isApproved(d.review);
    if (draft) drafts.push(where);
    if (hadith) days.push({ title: d.title, hadith, draft });
  }
  if (days.length !== 30) fail('ramadan', `has ${days.length} daily hadith; it needs 30, one for each day`);
  const duas = [];
  for (const d of r.duas ?? []) {
    const where = `ramadan du'a ${d.id ?? '(no id)'}`;
    if (!d.id || !d.title || !d.translit || !d.meaning) fail(where, 'needs an id, title, transliteration and meaning');
    // The du'a's Arabic is the hadith's own wording, checked like any excerpt.
    const hadith = await resolveHadith(where, d.ref, d.excerpt);
    const draft = !isApproved(d.review);
    if (draft) drafts.push(where);
    if (hadith) duas.push({ id: d.id, title: d.title, when: d.when ?? '', translit: d.translit, meaning: d.meaning, hadith, draft });
  }
  const iftar = r.iftar ? await checked('ramadan iftar', r.iftar) : null;
  const verses = {};
  for (const [key, ref] of Object.entries(r.verses ?? {})) {
    verses[key] = parseVerses(ref) ?? fail(`ramadan verses ${key}`, `verse ${ref} doesn't exist`);
  }
  const nights = r.seerahNights ?? [];
  for (const id of nights) if (!episodes[id]) fail('ramadan seerahNights', `"${id}" has no Seerah episode`);
  ramadan = { days, duas, iftar, verses, seerahNights: nights };
}

if (RELEASE) for (const d of drafts) fail(d, 'is not approved by a reviewer yet');
if (errors.length) {
  console.error(`Seerah content has ${errors.length} problem(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}

const out = { periods, places, threads, nodes, episodes, sunnahTopics: SUNNAH_TOPICS, sunnah };
await writeFile('assets/data/seerah.json', JSON.stringify(out));
if (ramadan) {
  await writeFile('assets/data/ramadan.json', JSON.stringify(ramadan));
  console.log(`Ramadan: ${ramadan.days.length} daily hadith, ${ramadan.duas.length} du'as, ${ramadan.seerahNights.length} Seerah nights.`);
}
console.log(`His way: ${sunnah.length} Sunnah cards.`);
console.log(
  `Seerah: ${nodes.length} timeline nodes, ${Object.keys(episodes).length} episodes, ` +
    `${nodes.reduce((n, x) => n + x.sources.filter((s) => s.type === 'hadith').length, 0) + Object.values(episodes).reduce((n, e) => n + e.blocks.filter((b) => b.type === 'hadith').length, 0)} hadith references checked.`,
);
if (drafts.length) console.log(`${drafts.length} item(s) are drafts awaiting review (hidden in release builds of the app).`);
if (unplaced.length) console.log(`Episodes waiting for a timeline node (not built): ${unplaced.join(', ')}`);
if (bookSourced.length) console.log(`Sources the reviewer must confirm by hand:\n  ${bookSourced.join('\n  ')}`);
