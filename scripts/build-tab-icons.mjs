// Renders the tab bar icons: fine single-weight line art in the spirit of the mushaf page's
// gold ornaments. Output is template artwork (black on transparent) so the tab bar tints it —
// gold when selected, grey otherwise.
//   node scripts/build-tab-icons.mjs   → assets/images/tabs/<name>@{1,2,3}x.png
import { mkdir, rm } from 'node:fs/promises';
import sharp from 'sharp';

const SIZE_PT = 28;
const STROKE = 4.4; // in the 96-unit design grid ≈ 1.3pt at 28pt

const lineAt = (width) =>
  `fill="none" stroke="#000" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const line = lineAt(STROKE);
const fine = lineAt(STROKE * 0.6);

const ICONS = {
  // Open mushaf resting on a rehal (folding Quran stand).
  quran: `
    <path ${line} d="M48 30 Q34 20 14 24 L14 62 Q34 58 48 68 Q62 58 82 62 L82 24 Q62 20 48 30 Z"/>
    <path ${line} d="M48 30 L48 68"/>
    <path ${line} d="M24 86 L58 66 M72 86 L38 66"/>
    <path ${fine} d="M22 35 Q32 33 40 38 M22 45 Q32 43 40 48 M74 35 Q64 33 56 38 M74 45 Q64 43 56 48"/>`,

  // Eight-pointed star (rub el hizb) with a centre point: worship tools.
  tools: `
    <rect ${line} x="25" y="25" width="46" height="46" rx="2"/>
    <rect ${line} x="25" y="25" width="46" height="46" rx="2" transform="rotate(45 48 48)"/>
    <circle cx="48" cy="48" r="7" fill="#000"/>`,

  // Slim headphones.
  audio: `
    <path ${line} d="M18 60 L18 50 Q18 18 48 18 Q78 18 78 50 L78 60"/>
    <rect ${line} x="14" y="54" width="16" height="26" rx="7"/>
    <rect ${line} x="66" y="54" width="16" height="26" rx="7"/>`,

  // Lantern (fanous).
  alerts: `
    <circle ${line} cx="48" cy="11" r="4"/>
    <path ${line} d="M36 28 Q48 12 60 28 Z"/>
    <path ${line} d="M34 28 L62 28 L66 62 L30 62 Z"/>
    <path ${fine} d="M48 28 L48 62"/>
    <path ${line} d="M30 62 L66 62 M38 62 L42 76 L54 76 L58 62"/>
    <path ${line} d="M48 76 L48 84"/>`,

  // A domed mosque with a crescent on the dome and a slim minaret beside it.
  mosques: `
    <path ${line} d="M12 84 L84 84"/>
    <path ${line} d="M18 84 L18 56 L66 56 L66 84"/>
    <path ${line} d="M22 56 C22 40 34 34 42 26 C50 34 62 40 62 56"/>
    <path ${fine} d="M42 26 L42 18"/>
    <path ${fine} d="M44.5 9 A5 5 0 1 0 44.5 17 A4 4 0 1 1 44.5 9 Z"/>
    <path ${line} d="M35 84 L35 72 Q42 63 49 72 L49 84"/>
    <path ${line} d="M74 84 L74 38 L84 38 L84 84"/>
    <path ${line} d="M72 38 L86 38 M74 38 L79 26 L84 38"/>
    <path ${fine} d="M74 52 L84 52"/>`,

  // Three book spines with an arch-topped volume.
  books: `
    <rect ${line} x="16" y="24" width="16" height="58" rx="2"/>
    <rect ${line} x="38" y="16" width="18" height="66" rx="2"/>
    <path ${line} d="M62 82 L62 34 Q71 22 80 34 L80 82 Z"/>
    <path ${fine} d="M16 36 L32 36 M16 70 L32 70 M38 30 L56 30 M38 68 L56 68"/>
    <path ${line} d="M12 86 L84 86"/>`,
};

await rm('assets/images/tabs', { recursive: true, force: true });
await mkdir('assets/images/tabs', { recursive: true });
for (const [name, body] of Object.entries(ICONS)) {
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">${body}</svg>`);
  for (const scale of [1, 2, 3]) {
    const px = SIZE_PT * scale;
    await sharp(svg, { density: 72 * (px / 96) * 4 })
      .resize(px, px)
      .png()
      .toFile(`assets/images/tabs/${name}${scale === 1 ? '' : `@${scale}x`}.png`);
  }
}
console.log('Rendered', Object.keys(ICONS).length * 3, 'tab icon files');
