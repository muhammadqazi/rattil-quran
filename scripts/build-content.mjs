// Builds the bundled devotional content (assets/data/*.json):
//   - Hisn al-Muslim (Sa'id al-Qahtani), Arabic + English, from hisnmuslim.com's public API
//   - The 99 Names of Allah, from the Aladhan API
// Responses are cached in scripts/.cache so re-runs are fast and offline.
//   npm run build:content
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const CACHE = 'scripts/.cache';
await mkdir(CACHE, { recursive: true });
await mkdir('assets/data', { recursive: true });

async function fetchJson(url) {
  const file = `${CACHE}/${createHash('sha1').update(url).digest('hex')}.json`;
  if (existsSync(file)) return JSON.parse(await readFile(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    try {
      // curl rather than fetch: some of these hosts stall Node's fetch on this network.
      const raw = execFileSync('curl', ['-sSfL', '-m', '60', '-A', 'Mozilla/5.0 (RattilQuran build)', url], {
        maxBuffer: 64 * 1024 * 1024,
      }).toString('utf8');
      // Some files carry raw line breaks inside strings; as whitespace they can all be spaces.
      const text = raw.replace(/^\uFEFF/, '').replace(/[\u0000-\u001F]+/g, ' ');
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        // One chapter (126) is missing the closing quote of its title key.
        json = JSON.parse(text.replace(/^\s*\{\s*"([^"]*?):?\s*\[/, (_, title) => `{"${title.trim()}": [`));
      }
      await writeFile(file, JSON.stringify(json));
      return json;
    } catch (err) {
      if (attempt >= 4) throw err;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
}

const clean = (s) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([،,.؛;:!?])/g, '$1')
    .trim();

// ---- Hisn al-Muslim ----------------------------------------------------------------------
const indexEn = (await fetchJson('https://www.hisnmuslim.com/api/en/husn_en.json')).English;
const indexAr = (await fetchJson('https://www.hisnmuslim.com/api/ar/husn_ar.json'))['العربية'];
const arTitle = new Map(indexAr.map((c) => [c.ID, c.TITLE]));

const chapters = [];
for (const c of indexEn) {
  const body = await fetchJson(`https://www.hisnmuslim.com/api/en/${c.ID}.json`);
  const items = Object.values(body)[0] ?? [];
  chapters.push({
    id: c.ID,
    title: clean(c.TITLE),
    titleAr: clean(arTitle.get(c.ID) ?? ''),
    items: items.map((it) => ({
      id: Number(it.ID),
      ar: clean(it.ARABIC_TEXT),
      tr: clean(it.LANGUAGE_ARABIC_TRANSLATED_TEXT),
      en: clean(it.TRANSLATED_TEXT),
      repeat: Math.max(1, Number(it.REPEAT) || 1),
    })),
  });
}
chapters.sort((a, b) => a.id - b.id);
const itemCount = chapters.reduce((n, c) => n + c.items.length, 0);
if (chapters.length < 100 || itemCount < 250) throw new Error(`Hisn al-Muslim looks incomplete: ${chapters.length} chapters, ${itemCount} items`);
await writeFile('assets/data/hisn.json', JSON.stringify(chapters));
console.log(`Hisn al-Muslim: ${chapters.length} chapters, ${itemCount} supplications`);

// ---- 99 Names --------------------------------------------------------------------------------
const asma = (await fetchJson('https://api.aladhan.com/v1/asmaAlHusna')).data.map((n) => ({
  n: n.number,
  ar: n.name,
  tr: n.transliteration,
  en: n.en.meaning,
}));
if (asma.length !== 99) throw new Error(`Expected 99 names, got ${asma.length}`);
await writeFile('assets/data/asma.json', JSON.stringify(asma));
console.log('Asma ul-Husna: 99 names');

// ---- Hadith collections index ---------------------------------------------------------------
// The hadiths themselves are downloaded per chapter in the app (fawazahmed0/hadith-api, Unlicense).
const HADITH_ORDER = ['bukhari', 'muslim', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah', 'malik', 'nawawi', 'qudsi', 'dehlawi'];
const HADITH_AR = {
  bukhari: 'صحيح البخاري',
  muslim: 'صحيح مسلم',
  abudawud: 'سنن أبي داود',
  tirmidhi: 'جامع الترمذي',
  nasai: 'سنن النسائي',
  ibnmajah: 'سنن ابن ماجه',
  malik: 'موطأ مالك',
  nawawi: 'الأربعون النووية',
  qudsi: 'الأحاديث القدسية',
  dehlawi: 'أربعون الدهلوي',
};
const hadithInfo = await fetchJson('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/info.json');
const collections = HADITH_ORDER.filter((k) => hadithInfo[k]).map((key) => {
  const m = hadithInfo[key].metadata;
  const sections = Object.entries(m.section_details)
    .map(([n, d]) => ({
      n: Number(n),
      title: clean(m.sections[n]) || (Number(n) === 0 ? 'Introduction' : `Book ${n}`),
      first: d.hadithnumber_first,
      last: d.hadithnumber_last,
    }))
    .filter((s) => s.last > 0)
    .sort((a, b) => a.n - b.n);
  return { key, name: m.name, nameAr: HADITH_AR[key], total: m.last_hadithnumber, sections };
});
await writeFile('assets/data/hadith.json', JSON.stringify(collections));
console.log(`Hadith: ${collections.length} collections, ${collections.reduce((n, c) => n + c.sections.length, 0)} books`);
