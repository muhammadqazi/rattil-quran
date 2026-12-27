// Downloads the KFGQPC V2 page fonts the app bundles (pages 1 and 2, so the first pages open
// offline) from Quran Foundation's documented font URL, the same one the app uses for every
// other page. They aren't in the repository: KFGQPC's terms don't allow offering them separately.
//
//   npm run fetch:fonts
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';

const DIR = 'assets/fonts/qpc-v2';
const PAGES = [1, 2];

await mkdir(DIR, { recursive: true });
for (const page of PAGES) {
  const out = `${DIR}/p${page}.ttf`;
  if (existsSync(out)) continue;
  const res = await fetch(`https://verses.quran.foundation/fonts/quran/hafs/v2/ttf/p${page}.ttf`);
  if (!res.ok) throw new Error(`Page ${page} font: HTTP ${res.status}`);
  await writeFile(out, new Uint8Array(await res.arrayBuffer()));
  console.log(`✓ ${out}`);
}
