// Builds the extension into dist/: the popup, the Quran reader and the service worker bundled by esbuild, plus the
// static files (manifest, popup page, styles, icons, store names) and the fonts.
// Run: npm run build   (then load dist/ at chrome://extensions with "Load unpacked")
import { copyFileSync, cpSync, mkdirSync, rmSync } from 'node:fs';

import { build } from 'esbuild';

const root = new URL('..', import.meta.url).pathname;
const dist = `${root}dist`;
rmSync(dist, { recursive: true, force: true });
mkdirSync(`${dist}/fonts`, { recursive: true });

await build({
  entryPoints: [`${root}src/popup.ts`, `${root}src/background.ts`, `${root}src/player.ts`],
  bundle: true,
  format: 'esm',
  target: 'chrome116',
  minify: true,
  outdir: dist,
  legalComments: 'none',
  // Arabic and other scripts as they are, not as \uXXXX escapes (which doubled the bundle).
  charset: 'utf8',
});

cpSync(`${root}static`, dist, { recursive: true });
// The reader's pages and surah headers, fetched one at a time (scripts/build-data.mjs).
cpSync(`${root}src/data/pages`, `${dist}/pages`, { recursive: true });
cpSync(`${root}src/data/headers`, `${dist}/headers`, { recursive: true });
cpSync(`${root}src/data/daily`, `${dist}/daily`, { recursive: true });
// Amiri Quran for the Arabic of the verses and hadith; Cairo for the Arabic and Urdu interface (Manrope
// has no Arabic letters), the same faces as the app. Both under the SIL Open Font License, which travels with them.
copyFileSync(`${root}node_modules/@fontsource/amiri-quran/files/amiri-quran-arabic-400-normal.woff2`, `${dist}/fonts/amiri-quran.woff2`);
copyFileSync(`${root}node_modules/@fontsource/amiri-quran/LICENSE`, `${dist}/fonts/amiri-quran-OFL.txt`);
copyFileSync(`${root}../assets/fonts/Cairo-Regular.ttf`, `${dist}/fonts/cairo.ttf`);
copyFileSync(`${root}../assets/fonts/Cairo-OFL.txt`, `${dist}/fonts/cairo-OFL.txt`);
// Manrope for the interface, the app's face (Latin and Cyrillic), under the SIL Open Font License.
const manrope = `${root}../node_modules/@expo-google-fonts/manrope`;
for (const w of ['400Regular', '500Medium', '600SemiBold']) copyFileSync(`${manrope}/${w}/Manrope_${w}.ttf`, `${dist}/fonts/manrope-${w.slice(0, 3)}.ttf`);
copyFileSync(`${manrope}/LICENSE_FONT`, `${dist}/fonts/manrope-OFL.txt`);

console.log('Built dist/');
