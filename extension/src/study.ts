// Word meanings and tafsir for the reader, from the Quran.com API as the app has them
// (src/data/word-meanings.ts, src/data/tafsir.ts). Fetched only when asked for, and kept for the session.
import type { Lang } from './i18n';

/** One word of a verse: the Arabic, its meaning, and how it's pronounced. */
export type WordMeaning = { ar: string; meaning: string; translit: string | null };

/** Languages Quran.com has word-by-word meanings in; anything else is English. */
const WORD_LANGUAGES: Partial<Record<Lang, string>> = { ur: 'ur', id: 'id', bn: 'bn', tr: 'tr' };

const pageWords = new Map<string, Promise<Record<string, WordMeaning>>>();

/** The meaning of every word on a mushaf page, keyed `18:10#3` (the third word of 18:10). */
export function loadPageWords(page: number, uiLang: Lang): Promise<Record<string, WordMeaning>> {
  const lang = WORD_LANGUAGES[uiLang] ?? 'en';
  const id = `${lang}:${page}`;
  if (!pageWords.has(id)) {
    const task = (async () => {
      const res = await fetch(`https://api.quran.com/api/v4/verses/by_page/${page}?words=true&per_page=50&language=${lang}&word_fields=text_uthmani`);
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as {
        verses: { verse_key: string; words: { position: number; char_type_name: string; text_uthmani?: string; translation?: { text?: string }; transliteration?: { text?: string | null } }[] }[];
      };
      const words: Record<string, WordMeaning> = {};
      for (const v of json.verses) {
        let n = 0;
        for (const w of v.words) {
          if (w.char_type_name !== 'word') continue;
          words[`${v.verse_key}#${++n}`] = { ar: w.text_uthmani ?? '', meaning: w.translation?.text ?? '', translit: w.transliteration?.text ?? null };
        }
      }
      return words;
    })();
    task.catch(() => pageWords.delete(id));
    pageWords.set(id, task);
  }
  return pageWords.get(id)!;
}

/** A token of Tanzil's text that is only a mark (a pause sign, the sajdah sign, the rub el hizb), not a word. */
export const isMark = (token: string) => !/[ء-يٱیے]/.test(token);

/** The app's tafsir books (src/data/tafsir.ts), served by the Quran.com API. */
export const TAFSIRS = [
  { id: 169, name: 'Ibn Kathir (abridged)', arabic: false },
  { id: 168, name: "Ma'arif al-Qur'an", arabic: false },
  { id: 16, name: 'التفسير الميسر', arabic: true },
  { id: 91, name: 'تفسير السعدي', arabic: true },
  { id: 14, name: 'تفسير ابن كثير', arabic: true },
  { id: 15, name: 'تفسير الطبري', arabic: true },
  { id: 90, name: 'تفسير القرطبي', arabic: true },
  { id: 94, name: 'تفسير البغوي', arabic: true },
] as const;
export type TafsirId = (typeof TAFSIRS)[number]['id'];

export type TafsirBlock = { type: 'heading' | 'text'; text: string; arabic: boolean };
/** A tafsir, or the verses it is explained together with (some books explain a group once). */
export type Tafsir = { blocks: TafsirBlock[]; together: string[] | null };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
const isMostlyArabic = (s: string) => {
  const letters = s.replace(/[\s\d\p{P}]/gu, '');
  if (!letters) return false;
  return (letters.match(/[؀-ۿ]/g)?.length ?? 0) / letters.length > 0.5;
};

/** The API's light HTML (headings and paragraphs) as plain blocks, never as markup. */
function parse(html: string): TafsirBlock[] {
  const blocks: TafsirBlock[] = [];
  for (const part of html.replace(/<br\s*\/?>/gi, '\n').split(/(<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>|<p[^>]*>[\s\S]*?<\/p>)/i)) {
    const text = decode(part.replace(/<[^>]+>/g, ''))
      // The source lost the ﷺ after the Prophet's name in places, leaving "the Prophet , who…".
      .replace(/\b(Prophet|Messenger of Allah|Allah's Messenger) (?=[,.;:)])/g, '$1 ﷺ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (text) blocks.push({ type: /^<h[1-6]/i.test(part) ? 'heading' : 'text', text, arabic: isMostlyArabic(text) });
  }
  return blocks;
}

const tafsirs = new Map<string, Promise<Tafsir>>();
export function loadTafsir(id: TafsirId, key: string): Promise<Tafsir> {
  const cacheKey = `${id}:${key}`;
  if (!tafsirs.has(cacheKey)) {
    const task = (async () => {
      const res = await fetch(`https://api.quran.com/api/v4/tafsirs/${id}/by_ayah/${key}`);
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as { tafsir?: { text?: string; verses?: Record<string, unknown> } };
      const group = Object.keys(json.tafsir?.verses ?? {});
      const blocks = parse(json.tafsir?.text ?? '');
      return { blocks, together: !blocks.length && group.length > 1 ? group : null };
    })();
    task.catch(() => tafsirs.delete(cacheKey));
    tafsirs.set(cacheKey, task);
  }
  return tafsirs.get(cacheKey)!;
}
