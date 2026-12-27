// Builds the extension's offline data from the website's data folder (../web/data), so the
// extension never needs the network:
//   src/data/verses.json  the verses of the day: Arabic (Tanzil) and the meaning in each language
//   src/data/hadith.json  an-Nawawi's Forty Hadith: Arabic, English, and French, Turkish, Bengali
//   src/data/pages/N.json the whole Quran in Arabic (Tanzil), a file per printed mushaf page, for the reader
//   src/data/headers/N.json each surah's header calligraphy from the printed mushaf (the app's database)
//   src/data/mushaf.json  the header frame, the page of every verse and where each juz begins
// Run: node scripts/build-data.mjs   (part of npm run build)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { build } from 'esbuild';

const web = new URL('../../web/data/', import.meta.url).pathname;
const out = new URL('../src/data/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const read = (p) => JSON.parse(readFileSync(web + p, 'utf8'));

// Verses that read well on their own, without the passage around them.
const REFS = `2:45 2:152 2:153 2:177 2:186 2:255 2:286 3:8 3:31 3:92 3:139 3:159 3:200 4:28 5:8 6:162 7:23
8:46 9:51 11:115 12:87 13:28 14:7 15:99 16:97 16:128 17:24 17:80 18:10 20:46 21:87 23:1 24:35 25:63 27:62
28:24 29:45 29:69 30:21 31:17 33:41 33:56 39:10 39:53 40:60 41:34 42:19 47:7 49:10 49:13 50:16 51:56 53:39
55:13 57:4 59:22 64:11 67:2 87:14 93:5 94:5 94:6 112:1`.split(/\s+/);

const LANGS = ['ar', 'ur', 'fr', 'es', 'de', 'ru', 'id', 'tr', 'bn', 'ms'];
const trans = Object.fromEntries(LANGS.map((l) => [l, read(`trans/${l}.json`)]));
const { surahs } = read('surahs.json');

const verses = REFS.map((ref) => {
  const [s, a] = ref.split(':').map(Number);
  const v = read(`surah/${s}.json`).verses[a - 1];
  const meaning = { en: v.en, ...Object.fromEntries(LANGS.map((l) => [l, trans[l].verses[s - 1][a - 1]])) };
  return { s, a, slug: surahs[s - 1].slug, name: surahs[s - 1].name, arabicName: surahs[s - 1].arabic, ar: v.ar, meaning };
});

const translators = { en: 'Marmaduke Pickthall', ...Object.fromEntries(LANGS.map((l) => [l, trans[l].translator])) };
writeFileSync(out + 'verses.json', JSON.stringify({ notice: read('surahs.json').notice, translators, verses }));

const nawawi = read('hadith/nawawi-40/1.json');
const hadithLangs = ['fr', 'tr', 'bn'];
const hadithTrans = Object.fromEntries(hadithLangs.map((l) => [l, read(`hadith/nawawi-40/1.${l}.json`)]));
const hadith = nawawi.map((h) => ({
  n: h.n,
  ar: h.ar,
  meaning: { en: h.en, ...Object.fromEntries(hadithLangs.filter((l) => hadithTrans[l][h.n]).map((l) => [l, hadithTrans[l][h.n]])) },
}));
writeFileSync(out + 'hadith.json', JSON.stringify(hadith));

// The verse and hadith of the day in one language each (src/data/daily/<lang>.json), so the popup reads
// only its own language, and only when the Prayer times tab shows them.
rmSync(out + 'daily', { recursive: true, force: true });
mkdirSync(out + 'daily');
for (const l of ['en', ...LANGS]) {
  writeFileSync(
    `${out}daily/${l}.json`,
    JSON.stringify({
      translator: translators[l],
      verses: verses.map((v) => ({ s: v.s, a: v.a, slug: v.slug, name: v.name, arabicName: v.arabicName, ar: v.ar, meaning: v.meaning[l] ?? v.meaning.en })),
      // No translation in the language: the English, marked so it is set left to right.
      hadith: hadith.map((h) => ({ n: h.n, ar: h.ar, meaning: l === 'ar' ? '' : (h.meaning[l] ?? h.meaning.en), english: l !== 'en' && !h.meaning[l] })),
    }),
  );
}

writeFileSync(out + 'surahs.json', JSON.stringify(surahs.map((s) => ({ n: s.n, slug: s.slug, name: s.name, arabic: s.arabic, meaning: s.meaning, verses: s.verses, place: s.place, page: s.page }))));

// The reader's text: the Arabic verbatim (Tanzil) with Pickthall's English meaning, laid out by the printed
// Madinah mushaf's pages (a page can end one surah and begin the next). Read one page at a time (fetched,
// never bundled): the home screen and the reader's verse panel show the meaning under the Arabic.
rmSync(out + 'quran', { recursive: true, force: true });
rmSync(out + 'pages', { recursive: true, force: true });
mkdirSync(out + 'pages');
const pages = Array.from({ length: 604 }, () => ({ juz: 0, verses: [] }));
const versePages = [];
for (const { n } of surahs) {
  const verses = read(`surah/${n}.json`).verses;
  versePages.push(verses.map((v) => v.page));
  for (const v of verses) {
    const page = pages[v.page - 1];
    page.juz ||= v.juz;
    page.verses.push({ s: n, a: v.a, ar: v.ar, en: v.en, ...(v.sajdah ? { sajdah: true } : {}) });
  }
}
pages.forEach((p, i) => writeFileSync(`${out}pages/${i + 1}.json`, JSON.stringify(p)));

// The surah headers of the printed mushaf (King Fahd Complex frame and calligraphy), as the app draws them:
// one frame for all, and each surah's name.
const db = new URL('../../assets/db/quran.db', import.meta.url).pathname;
const headers = JSON.parse(execFileSync('sqlite3', ['-json', db, 'SELECT surah, view_box, frame, name FROM surah_headers ORDER BY surah'], { maxBuffer: 64 << 20 }));
rmSync(out + 'headers', { recursive: true, force: true });
mkdirSync(out + 'headers');
for (const h of headers) writeFileSync(`${out}headers/${h.surah}.json`, JSON.stringify({ name: h.name }));
const juz = read('juz.json').juz.map((j) => ({ n: j.n, s: j.start.s, a: j.start.a }));
// The page of every verse and where each juz begins, bundled; the header frame, read by the reader when it opens.
writeFileSync(out + 'mushaf.json', JSON.stringify({ versePages, juz }));
writeFileSync(out + 'headers/frame.json', JSON.stringify({ viewBox: headers[0].view_box, frame: headers[0].frame }));

// Words the app already says in all eleven languages (src/i18n), so the extension speaks the same.
const APP_KEYS = [
  'prayer.name.fajr', 'prayer.name.sunrise', 'prayer.name.dhuhr', 'prayer.name.asr', 'prayer.name.maghrib', 'prayer.name.isha',
  'prayer.countdown.hm', 'prayer.countdown.m', 'prayer.screen.inCountdown',
  'prayer.location.where', 'prayer.location.useMine', 'prayer.location.chooseCity', 'prayer.location.search',
  'prayer.location.finding', 'prayer.location.unavailable', 'prayer.location.title',
  'prayer.screen.asr.hanafi', 'prayer.method.auto', 'prayer.settings.method',
  'prayer.alerts.daily.dailyVerse', 'notify.prayer.body',
  'common.settings.title', 'common.settings.language', 'common.close',
  'reader.home.continueLabel', 'reader.tab.surahs', 'reader.page', 'reader.juz', 'reader.settings.textSize',
  'audio.player.prevSurah', 'audio.player.nextSurah',
  'reader.runningHead', 'reader.tab.juz', 'reader.index.surahSubtitle', 'reader.meccan', 'reader.medinan', 'reader.surahHeaderLabel',
  'reader.home.title', 'reader.home.continue', 'reader.home.pageJuz', 'reader.home.progress', 'reader.home.resume',
  'reader.home.readToday', 'reader.home.streak', 'reader.count.pages.one', 'reader.count.pages.other',
  'reader.count.days.one', 'reader.count.days.other', 'prayer.screen.title', 'prayer.screen.next',
  'common.reciterStyle.murattal', 'common.reciterStyle.mujawwad', 'common.reciterStyle.muallim',
  'audio.listen.title', 'audio.listen.subtitle', 'audio.listen.defaultReciter', 'audio.listen.nowPlaying', 'audio.listen.loading',
  'audio.listen.followsAlong', 'audio.play', 'audio.pause', 'audio.player.prevVerse', 'audio.player.nextVerse', 'audio.player.stopClose',
  'audio.tafsir.title', 'audio.tafsir.offline', 'common.tafsir.explainedTogether', 'reader.word.offline', 'reader.word.none',
  'reader.word.close', 'reader.verse.close', 'reader.verse.meta', 'reader.verse.play', 'reader.verse.copy', 'reader.verse.copied',
  'common.back', 'common.menu', 'common.drawer.home', 'common.drawer.mosques', 'reader.home.search', 'reader.home.surahSubtitle', 'reader.tab.bookmarks',
  'reader.verse.save', 'reader.controls.removeBookmark', 'audio.reciter.title', 'reader.change',
];
const app = new URL('../../src/i18n/', import.meta.url).pathname;
const ALL = ['en', ...LANGS];
const NAMESPACES = ['prayer', 'notify', 'common', 'reader', 'audio'];
const entry = ALL.map((l) => NAMESPACES.map((ns) => `import ${l}_${ns} from './${l}/${ns}';`).join('\n')).join('\n') +
  `\nexport default { ${ALL.map((l) => `${l}: { ${NAMESPACES.map((ns) => `...${l}_${ns}`).join(', ')} }`).join(', ')} };` +
  `\nexport { LANGUAGE_INFO } from './languages';`;
const { outputFiles } = await build({ stdin: { contents: entry, resolveDir: app, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false });
const mod = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const appStrings = Object.fromEntries(ALL.map((l) => [l, Object.fromEntries(APP_KEYS.map((k) => [k, mod.default[l][k] ?? mod.default.en[k]]))]));
const missing = APP_KEYS.filter((k) => !mod.default.en[k]);
if (missing.length) throw new Error(`Not in the app's English strings: ${missing.join(', ')}`);
writeFileSync(out + 'app-strings.json', JSON.stringify({ strings: appStrings, languages: mod.LANGUAGE_INFO }));

// The app's logo (رتّل in Marhey Bold, src/constants/logo.ts, made by scripts/build-logo.mjs), as outlines.
const logoSrc = new URL('../../src/constants/logo.ts', import.meta.url).pathname;
const logoBuild = await build({ entryPoints: [logoSrc], bundle: true, format: 'esm', platform: 'node', write: false });
const logo = await import(`data:text/javascript;base64,${Buffer.from(logoBuild.outputFiles[0].text).toString('base64')}`);
writeFileSync(out + 'logo.json', JSON.stringify({ width: logo.LogoViewBox.width, height: logo.LogoViewBox.height, paths: logo.LogoStrokes.map((x) => x.d) }));

console.log(`${verses.length} verses, ${hadith.length} hadith, ${APP_KEYS.length} app strings in ${ALL.length} languages`);
