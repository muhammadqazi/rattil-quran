// Builds the site's Quran data from the Tanzil downloads in data-src/:
//   data/surahs.json        114 surahs with names, slugs, verse counts, revelation place
//   data/juz.json           where each of the 30 juz starts and ends
//   data/surah/<n>.json     every verse: Arabic (Tanzil Uthmani) + Pickthall (public domain)
// Tanzil's licence asks for its notice in every derived file, so each one carries it.
// Run: node scripts/build-data.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const src = join(root, 'data-src');
const out = join(root, 'data');
mkdirSync(join(out, 'surah'), { recursive: true });

const TANZIL_NOTICE =
  'Quran text: Tanzil Quran Text (Uthmani, version 1.1), Copyright (C) 2007-2026 Tanzil Project, ' +
  'licensed under Creative Commons Attribution 3.0. Verbatim copy, unchanged. https://tanzil.net';
const PICKTHALL_NOTICE =
  'English: Marmaduke Pickthall, The Meaning of the Glorious Koran (1930), public domain; text via tanzil.net.';

// URL slugs and English names in the spelling most readers search for.
const NAMES = [
  ['al-fatihah', 'Al-Fatihah', 'The Opener'], ['al-baqarah', 'Al-Baqarah', 'The Cow'],
  ['ali-imran', "Ali 'Imran", 'Family of Imran'], ['an-nisa', 'An-Nisa', 'The Women'],
  ['al-maidah', "Al-Ma'idah", 'The Table Spread'], ['al-anam', "Al-An'am", 'The Cattle'],
  ['al-araf', "Al-A'raf", 'The Heights'], ['al-anfal', 'Al-Anfal', 'The Spoils of War'],
  ['at-tawbah', 'At-Tawbah', 'The Repentance'], ['yunus', 'Yunus', 'Jonah'],
  ['hud', 'Hud', 'Hud'], ['yusuf', 'Yusuf', 'Joseph'], ['ar-rad', "Ar-Ra'd", 'The Thunder'],
  ['ibrahim', 'Ibrahim', 'Abraham'], ['al-hijr', 'Al-Hijr', 'The Rocky Tract'],
  ['an-nahl', 'An-Nahl', 'The Bee'], ['al-isra', 'Al-Isra', 'The Night Journey'],
  ['al-kahf', 'Al-Kahf', 'The Cave'], ['maryam', 'Maryam', 'Mary'], ['taha', 'Ta-Ha', 'Ta-Ha'],
  ['al-anbiya', 'Al-Anbiya', 'The Prophets'], ['al-hajj', 'Al-Hajj', 'The Pilgrimage'],
  ['al-muminun', "Al-Mu'minun", 'The Believers'], ['an-nur', 'An-Nur', 'The Light'],
  ['al-furqan', 'Al-Furqan', 'The Criterion'], ['ash-shuara', "Ash-Shu'ara", 'The Poets'],
  ['an-naml', 'An-Naml', 'The Ant'], ['al-qasas', 'Al-Qasas', 'The Stories'],
  ['al-ankabut', "Al-'Ankabut", 'The Spider'], ['ar-rum', 'Ar-Rum', 'The Romans'],
  ['luqman', 'Luqman', 'Luqman'], ['as-sajdah', 'As-Sajdah', 'The Prostration'],
  ['al-ahzab', 'Al-Ahzab', 'The Combined Forces'], ['saba', 'Saba', 'Sheba'],
  ['fatir', 'Fatir', 'Originator'], ['ya-sin', 'Ya-Sin', 'Ya-Sin'],
  ['as-saffat', 'As-Saffat', 'Those Who Set the Ranks'], ['sad', 'Sad', 'The Letter Sad'],
  ['az-zumar', 'Az-Zumar', 'The Troops'], ['ghafir', 'Ghafir', 'The Forgiver'],
  ['fussilat', 'Fussilat', 'Explained in Detail'], ['ash-shura', 'Ash-Shura', 'The Consultation'],
  ['az-zukhruf', 'Az-Zukhruf', 'The Ornaments of Gold'], ['ad-dukhan', 'Ad-Dukhan', 'The Smoke'],
  ['al-jathiyah', 'Al-Jathiyah', 'The Crouching'], ['al-ahqaf', 'Al-Ahqaf', 'The Wind-Curved Sandhills'],
  ['muhammad', 'Muhammad', 'Muhammad'], ['al-fath', 'Al-Fath', 'The Victory'],
  ['al-hujurat', 'Al-Hujurat', 'The Rooms'], ['qaf', 'Qaf', 'The Letter Qaf'],
  ['adh-dhariyat', 'Adh-Dhariyat', 'The Winnowing Winds'], ['at-tur', 'At-Tur', 'The Mount'],
  ['an-najm', 'An-Najm', 'The Star'], ['al-qamar', 'Al-Qamar', 'The Moon'],
  ['ar-rahman', 'Ar-Rahman', 'The Beneficent'], ['al-waqiah', "Al-Waqi'ah", 'The Inevitable'],
  ['al-hadid', 'Al-Hadid', 'The Iron'], ['al-mujadila', 'Al-Mujadila', 'The Pleading Woman'],
  ['al-hashr', 'Al-Hashr', 'The Exile'], ['al-mumtahanah', 'Al-Mumtahanah', 'She That Is to Be Examined'],
  ['as-saff', 'As-Saff', 'The Ranks'], ['al-jumuah', "Al-Jumu'ah", 'The Congregation, Friday'],
  ['al-munafiqun', 'Al-Munafiqun', 'The Hypocrites'], ['at-taghabun', 'At-Taghabun', 'The Mutual Disillusion'],
  ['at-talaq', 'At-Talaq', 'The Divorce'], ['at-tahrim', 'At-Tahrim', 'The Prohibition'],
  ['al-mulk', 'Al-Mulk', 'The Sovereignty'], ['al-qalam', 'Al-Qalam', 'The Pen'],
  ['al-haqqah', 'Al-Haqqah', 'The Reality'], ['al-maarij', "Al-Ma'arij", 'The Ascending Stairways'],
  ['nuh', 'Nuh', 'Noah'], ['al-jinn', 'Al-Jinn', 'The Jinn'],
  ['al-muzzammil', 'Al-Muzzammil', 'The Enshrouded One'], ['al-muddaththir', 'Al-Muddaththir', 'The Cloaked One'],
  ['al-qiyamah', 'Al-Qiyamah', 'The Resurrection'], ['al-insan', 'Al-Insan', 'The Man'],
  ['al-mursalat', 'Al-Mursalat', 'The Emissaries'], ['an-naba', 'An-Naba', 'The Tidings'],
  ['an-naziat', "An-Nazi'at", 'Those Who Drag Forth'], ['abasa', "'Abasa", 'He Frowned'],
  ['at-takwir', 'At-Takwir', 'The Overthrowing'], ['al-infitar', 'Al-Infitar', 'The Cleaving'],
  ['al-mutaffifin', 'Al-Mutaffifin', 'The Defrauding'], ['al-inshiqaq', 'Al-Inshiqaq', 'The Sundering'],
  ['al-buruj', 'Al-Buruj', 'The Mansions of the Stars'], ['at-tariq', 'At-Tariq', 'The Nightcomer'],
  ['al-ala', "Al-A'la", 'The Most High'], ['al-ghashiyah', 'Al-Ghashiyah', 'The Overwhelming'],
  ['al-fajr', 'Al-Fajr', 'The Dawn'], ['al-balad', 'Al-Balad', 'The City'],
  ['ash-shams', 'Ash-Shams', 'The Sun'], ['al-layl', 'Al-Layl', 'The Night'],
  ['ad-duha', 'Ad-Duha', 'The Morning Hours'], ['ash-sharh', 'Ash-Sharh', 'The Relief'],
  ['at-tin', 'At-Tin', 'The Fig'], ['al-alaq', "Al-'Alaq", 'The Clot'],
  ['al-qadr', 'Al-Qadr', 'The Power'], ['al-bayyinah', 'Al-Bayyinah', 'The Clear Proof'],
  ['az-zalzalah', 'Az-Zalzalah', 'The Earthquake'], ['al-adiyat', "Al-'Adiyat", 'The Courser'],
  ['al-qariah', "Al-Qari'ah", 'The Calamity'], ['at-takathur', 'At-Takathur', 'The Rivalry in World Increase'],
  ['al-asr', "Al-'Asr", 'The Declining Day'], ['al-humazah', 'Al-Humazah', 'The Traducer'],
  ['al-fil', 'Al-Fil', 'The Elephant'], ['quraysh', 'Quraysh', 'Quraysh'],
  ['al-maun', "Al-Ma'un", 'The Small Kindnesses'], ['al-kawthar', 'Al-Kawthar', 'The Abundance'],
  ['al-kafirun', 'Al-Kafirun', 'The Disbelievers'], ['an-nasr', 'An-Nasr', 'The Divine Support'],
  ['al-masad', 'Al-Masad', 'The Palm Fiber'], ['al-ikhlas', 'Al-Ikhlas', 'The Sincerity'],
  ['al-falaq', 'Al-Falaq', 'The Daybreak'], ['an-nas', 'An-Nas', 'Mankind'],
];
if (NAMES.length !== 114) throw new Error(`expected 114 names, got ${NAMES.length}`);

const lines = (file) =>
  readFileSync(join(src, file), 'utf8')
    .split('\n')
    .filter((l) => /^\d+\|\d+\|/.test(l))
    .map((l) => {
      const [s, a, ...t] = l.split('|');
      return { s: +s, a: +a, t: t.join('|').trim() };
    });

const ar = lines('quran-uthmani.txt');
const en = lines('en.pickthall.txt');
if (ar.length !== 6236 || en.length !== 6236) throw new Error(`verse counts: ${ar.length} / ${en.length}`);

const xml = readFileSync(join(src, 'quran-data.xml'), 'utf8');
const attrs = (tag) =>
  [...xml.matchAll(new RegExp(`<${tag} ([^>]+?)/>`, 'g'))].map((m) =>
    Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map((x) => [x[1], x[2]])),
  );
const suras = attrs('sura');
const juzStarts = attrs('juz').map((j) => ({ s: +j.sura, a: +j.aya }));
const pages = attrs('page').map((p) => ({ s: +p.sura, a: +p.aya }));
const sajdas = new Set(attrs('sajda').map((x) => `${x.sura}:${x.aya}`));

// Index of a verse in reading order, to place it inside a juz or a mushaf page.
const startIndex = suras.map((s) => +s.start);
const idx = (s, a) => startIndex[s - 1] + a - 1;
const juzOf = (s, a) => juzStarts.filter((j) => idx(j.s, j.a) <= idx(s, a)).length;
const pageOf = (s, a) => pages.filter((p) => idx(p.s, p.a) <= idx(s, a)).length;

const surahs = suras.map((x, i) => {
  const n = i + 1;
  const [slug, name, meaning] = NAMES[i];
  return {
    n,
    slug,
    name,
    meaning,
    arabic: x.name,
    verses: +x.ayas,
    place: x.type === 'Meccan' ? 'Makkah' : 'Madinah',
    order: +x.order,
    juz: juzOf(n, 1),
    page: pageOf(n, 1),
  };
});
writeFileSync(join(out, 'surahs.json'), JSON.stringify({ notice: TANZIL_NOTICE, surahs }));

const juz = juzStarts.map((start, i) => {
  const next = juzStarts[i + 1];
  const endIdx = next ? idx(next.s, next.a) - 1 : 6235;
  const endS = startIndex.filter((st) => st <= endIdx).length;
  return { n: i + 1, start, end: { s: endS, a: endIdx - startIndex[endS - 1] + 1 } };
});
writeFileSync(join(out, 'juz.json'), JSON.stringify({ notice: TANZIL_NOTICE, juz }));

for (const s of surahs) {
  const verses = ar
    .filter((v) => v.s === s.n)
    .map((v) => {
      const e = en[idx(v.s, v.a)];
      if (e.s !== v.s || e.a !== v.a) throw new Error(`misaligned at ${v.s}:${v.a}`);
      return {
        a: v.a,
        ar: v.t,
        en: e.t,
        juz: juzOf(v.s, v.a),
        page: pageOf(v.s, v.a),
        ...(sajdas.has(`${v.s}:${v.a}`) ? { sajdah: true } : {}),
      };
    });
  if (verses.length !== s.verses) throw new Error(`surah ${s.n}: ${verses.length} != ${s.verses}`);
  writeFileSync(
    join(out, 'surah', `${s.n}.json`),
    JSON.stringify({ notice: [TANZIL_NOTICE, PICKTHALL_NOTICE], verses }),
  );
}
console.log(`surahs: ${surahs.length}, juz: ${juz.length}, verses: ${ar.length}`);

// ---- Translations for the other site languages (Tanzil, verbatim; non-commercial use, link back).
// One mainstream, widely printed translation per language, chosen for the site's Sunni readers.
export const TRANSLATIONS = {
  fr: { id: 'fr.hamidullah', translator: 'Muhammad Hamidullah' },
  es: { id: 'es.garcia', translator: 'Muhammad Isa García' },
  de: { id: 'de.bubenheim', translator: 'A. S. F. Bubenheim and N. Elyas' },
  ru: { id: 'ru.kuliev', translator: 'Elmir Kuliev' },
  id: { id: 'id.indonesian', translator: 'Kementerian Agama Republik Indonesia' },
  tr: { id: 'tr.diyanet', translator: 'Diyanet İşleri' },
  bn: { id: 'bn.bengali', translator: 'Muhiuddin Khan' },
  ms: { id: 'ms.basmeih', translator: 'Abdullah Muhammad Basmeih' },
  ur: { id: 'ur.junagarhi', translator: 'محمد جوناگڑھی' },
  // Arabic readers need no translation; the meaning line is the King Fahd Complex's Tafsir al-Muyassar.
  ar: { id: 'ar.muyassar', translator: 'التفسير الميسر، مجمع الملك فهد' },
};
mkdirSync(join(out, 'trans'), { recursive: true });
for (const [lang, t] of Object.entries(TRANSLATIONS)) {
  const rows = lines(join('trans', `${t.id}.txt`));
  if (rows.length !== 6236) throw new Error(`${t.id}: ${rows.length} verses`);
  const verses = surahs.map((s) => rows.filter((r) => r.s === s.n).map((r) => r.t));
  verses.forEach((v, i) => {
    if (v.length !== surahs[i].verses) throw new Error(`${t.id} surah ${i + 1}: ${v.length}`);
  });
  writeFileSync(
    join(out, 'trans', `${lang}.json`),
    JSON.stringify({
      notice: `Translation: ${t.translator} (${t.id}), from the Tanzil Project, https://tanzil.net/trans/. Verbatim; for non-commercial use.`,
      id: t.id,
      translator: t.translator,
      verses,
    }),
  );
}
console.log(`translations: ${Object.keys(TRANSLATIONS).join(', ')}`);
