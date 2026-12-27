// Makes the Chrome Web Store images in store/images from the real, built popup, with headless Chrome:
// five 1280×800 screenshots (store/shot.html) and the two promo tiles (store/tile.html).
// Run from extension/, after `npm run build`:  node store/make-images.mjs
// It copies dist/ to .preview/ with the chrome.* stand-in (store/shim.js) and these pages, and serves it itself.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { cpSync, copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';

const here = new URL('.', import.meta.url).pathname;
const ext = new URL('..', import.meta.url).pathname;
const dist = join(ext, 'dist');
const preview = join(ext, '.preview');
const out = join(here, 'images');
// sharp comes from the app's own node_modules, one folder up.
const sharp = createRequire(new URL('../../package.json', import.meta.url))('sharp');
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(join(dist, 'popup.js'))) throw new Error('No dist/ yet: run `npm run build` first.');

// The built popup, with the stand-in loaded before its own script.
rmSync(preview, { recursive: true, force: true });
cpSync(dist, preview, { recursive: true });
for (const page of ['popup.html', 'player.html']) {
  const file = join(preview, page);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/(\s*)(<script[^>]*type="module")/, '$1<script src="shim.js"></script>$1$2'));
}
for (const f of ['shim.js', 'shot.html', 'tile.html']) copyFileSync(join(here, f), join(preview, f));
copyFileSync(join(ext, 'src/data/logo.json'), join(preview, 'logo.json'));

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'popup.html';
  try {
    const body = await readFile(join(preview, path));
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
mkdirSync(out, { recursive: true });

// One fixed moment, so every image agrees: Monday 9 November 2026, 1:29 PM in London, 25 minutes before Asr.
const now = Date.UTC(2026, 10, 9, 13, 29);
const london = { name: 'London', lat: 51.5074, lng: -0.1278, country: 'GB', tz: 'Europe/London' };
const settings = JSON.stringify({ lang: 'en', langChosen: true, place: london, notify: true, badge: true, method: 'auto', hanafi: false });
// Stopped at the start of Al-Mulk (page 562), with Mishari al-Afasy chosen and Ibn Kathir for tafsir.
const local = JSON.stringify({ quranAt: { s: 67, a: 1, page: 562 }, readerTipSeen: true, reciter: 7, tafsir: 169, saved: ['2:255'] });
const popupQuery = (extra = {}) => new URLSearchParams({ settings, local, now: String(now), ...extra }).toString();

const SHOTS = [
  { file: '1-home', scene: 'home', theme: 'dark', zoom: 1.2, caption: 'Pick up at the ayah where you stopped' },
  { file: '2-prayer', scene: 'prayer', theme: 'dark', zoom: 1.2, badge: true, caption: 'Prayer times, with a countdown on the icon' },
  { file: '3-tafsir', scene: 'tafsir', theme: 'dark', zoom: 1.06, caption: 'Read the mushaf with tafsir beside the page' },
  { file: '4-listen', scene: 'listen', theme: 'dark', zoom: 1.2, audio: { status: 'playing', reciter: 7, surah: 67, verse: 4 },
    caption: 'Listen to the whole Quran, even with the popup closed' },
  { file: '5-hadith', scene: 'hadith', theme: 'light', zoom: 1.2, caption: 'A hadith from an\u2011Nawawi’s Forty each day' },
];

// Chrome runs alongside, not blocking: this same process serves it the pages.
// Shot at 3× and shrunk to the store's exact size: text, Arabic and icons come out much crisper than a 1× shot.
const SCALE = 3;
async function shoot(url, file, size, dark) {
  const big = join(out, `${file}@${SCALE}x.png`);
  await promisify(execFile)(chrome, [
    '--headless=new', '--hide-scrollbars', `--force-device-scale-factor=${SCALE}`, `--window-size=${size}`, '--virtual-time-budget=15000',
    `--blink-settings=preferredColorScheme=${dark ? 0 : 1}`, `--screenshot=${big}`, url,
  ], { timeout: 90000 });
  const [w, h] = size.split(',').map(Number);
  await sharp(big).resize(w, h, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toFile(join(out, `${file}.png`));
  rmSync(big);
  console.log(`${file}.png`);
}

try {
  for (const s of SHOTS) {
    const popup = popupQuery(s.audio ? { session: JSON.stringify({ audio: s.audio }) } : {});
    const q = new URLSearchParams({ scene: s.scene, caption: s.caption, zoom: String(s.zoom), popup, ...(s.badge ? { badge: '1' } : {}) });
    await shoot(`${base}/shot.html?${q}`, s.file, '1280,800', s.theme === 'dark');
  }
  await shoot(`${base}/tile.html?kind=small`, 'promo-tile', '440,280', true);
  await shoot(`${base}/tile.html?${new URLSearchParams({ kind: 'marquee', popup: popupQuery() })}`, 'marquee-tile', '1400,560', true);
} finally {
  server.close();
}
