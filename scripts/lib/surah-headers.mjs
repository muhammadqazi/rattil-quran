// Converts KFGQPC printed-mushaf surah headers (one glyph per surah) into SVG path data with the
// decorative frame and the surah name separated, so the reader can draw the frame as fine line
// work and the name crisp. Shared by build-surah-headers.mjs and build-quran-db.mjs.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import * as hb from 'harfbuzzjs';

const FONT = 'assets/fonts/qpc-surah/QCF_SurahHeader_COLOR-Regular.ttf';
const CODES_FILE = 'src/constants/surah-header-codes.ts';

const round = (n) => Math.round(n);

/** Splits an absolute path into subpaths, flipping y (font units are y-up). */
function subpathsOf(d) {
  const tokens = d.match(/[MLQCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const subs = [];
  let cur = null;
  for (let i = 0; i < tokens.length; ) {
    const cmd = tokens[i++].toUpperCase();
    const arity = { M: 2, L: 2, Q: 4, C: 6, Z: 0 }[cmd];
    const nums = tokens.slice(i, i + arity).map(Number);
    i += arity;
    if (cmd === 'M') subs.push((cur = { parts: [], xs: [], ys: [] }));
    const pts = [];
    for (let k = 0; k < nums.length; k += 2) {
      pts.push(round(nums[k]), round(-nums[k + 1]));
      cur.xs.push(nums[k]);
      cur.ys.push(-nums[k + 1]);
    }
    cur.parts.push(cmd === 'Z' ? 'Z' : cmd + pts.join(' '));
  }
  return subs.map((s) => ({
    d: s.parts.join(''),
    minX: Math.min(...s.xs), maxX: Math.max(...s.xs), minY: Math.min(...s.ys), maxY: Math.max(...s.ys),
  }));
}

/** Loads the header font once; returns a function that builds the art for surah `n`. */
export async function createSurahHeaderBuilder() {
  const codes = [...(await readFile(CODES_FILE, 'utf8')).matchAll(/'\\u([0-9A-F]{4})'/g)].map((m) =>
    String.fromCharCode(parseInt(m[1], 16)),
  );
  if (!existsSync(FONT)) {
    throw new Error(
      `${FONT} is missing. It is the KFGQPC surah-header font, which we can't redistribute: download ` +
        'QCF_SurahHeader_COLOR from Tarteel\'s Quranic Universal Library (qul.tarteel.ai) and put it there.',
    );
  }
  const data = await readFile(FONT);
  const font = new hb.Font(new hb.Face(new hb.Blob(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))));

  return function buildSurahHeader(n) {
    const buf = new hb.Buffer();
    buf.addText(codes[n - 1]);
    buf.guessSegmentProperties();
    hb.shape(font, buf);
    const subs = subpathsOf(font.glyphToPath(buf.getGlyphInfos()[0].codepoint));

    const minX = Math.min(...subs.map((s) => s.minX)), maxX = Math.max(...subs.map((s) => s.maxX));
    const minY = Math.min(...subs.map((s) => s.minY)), maxY = Math.max(...subs.map((s) => s.maxY));
    const w = maxX - minX, h = maxY - minY;

    // The name sits in the centre of the inner panel; everything else is frame and ornament.
    const isName = (s) => {
      const cx = (s.minX + s.maxX) / 2 - minX, cy = (s.minY + s.maxY) / 2 - minY;
      return cx > w * 0.22 && cx < w * 0.78 && cy > h * 0.2 && cy < h * 0.8 && s.maxX - s.minX < w * 0.5 && s.maxY - s.minY < h * 0.7;
    };
    // The outermost border line (spans the whole glyph) is dropped; the chain band and corner
    // ornaments carry the frame on their own.
    const isOuterBorder = (s) => s.maxX - s.minX > w * 0.99 && s.maxY - s.minY > h * 0.99;

    return {
      viewBox: [round(minX), round(minY), round(w), round(h)],
      frame: subs.filter((s) => !isName(s) && !isOuterBorder(s)).map((s) => s.d).join(''),
      name: subs.filter(isName).map((s) => s.d).join(''),
    };
  };
}
