import { useEffect, useState } from 'react';

import { getCachedText, setCachedText } from '@/data/user-db';

/** One word of a verse: the Arabic, its meaning, and how it's pronounced. */
export type WordMeaning = { ar: string; meaning: string; translit: string | null };
type PageWords = Record<string, WordMeaning>;

/** Languages Quran.com has word-by-word meanings in; anything else falls back to English. */
const WORD_LANGUAGES: [match: RegExp, code: string][] = [
  [/urdu/i, 'ur'],
  [/indonesia/i, 'id'],
  [/bengali/i, 'bn'],
  [/türkçe|turkish/i, 'tr'],
];
export const wordLanguage = (translationLanguage: string) =>
  WORD_LANGUAGES.find(([re]) => re.test(translationLanguage))?.[1] ?? 'en';

const memory = new Map<string, Promise<PageWords>>();

/**
 * The meaning of every word on a mushaf page, keyed `verse#position`. Downloaded once per page
 * and language from Quran.com, then kept offline.
 */
export function loadPageWords(page: number, lang: string): Promise<PageWords> {
  const id = `${lang}:${page}`;
  const pending = memory.get(id);
  if (pending) return pending;
  const task = (async () => {
    const source = `wbw-${lang}`;
    const cached = getCachedText(source, String(page));
    if (cached) return JSON.parse(cached) as PageWords;
    const res = await fetch(
      `https://api.quran.com/api/v4/verses/by_page/${page}?words=true&per_page=50&language=${lang}&word_fields=text_uthmani`,
    );
    if (!res.ok) throw new Error(`Word meanings request failed (${res.status})`);
    const json = (await res.json()) as {
      verses: {
        verse_key: string;
        words: {
          position: number;
          char_type_name: string;
          text_uthmani?: string;
          translation?: { text?: string };
          transliteration?: { text?: string | null };
        }[];
      }[];
    };
    const words: PageWords = {};
    for (const v of json.verses) {
      for (const w of v.words) {
        if (w.char_type_name !== 'word') continue;
        words[`${v.verse_key}#${w.position}`] = {
          ar: w.text_uthmani ?? '',
          meaning: w.translation?.text ?? '',
          translit: w.transliteration?.text ?? null,
        };
      }
    }
    setCachedText(source, String(page), JSON.stringify(words));
    return words;
  })();
  task.catch(() => memory.delete(id));
  memory.set(id, task);
  return task;
}

/** A word's meaning, loading the page's words if needed. */
export function useWordMeaning(page: number, key: string | null, lang: string) {
  const [state, setState] = useState<{ id: string; word: WordMeaning | null; failed: boolean } | null>(null);
  const id = key ? `${lang}:${page}:${key}` : '';
  useEffect(() => {
    if (!key) return;
    let live = true;
    loadPageWords(page, lang).then(
      (words) => live && setState({ id, word: words[key] ?? null, failed: false }),
      () => live && setState({ id, word: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [id, key, lang, page]);
  if (!key) return { status: 'idle' as const };
  if (!state || state.id !== id) return { status: 'loading' as const };
  if (state.failed) return { status: 'error' as const };
  return { status: 'ready' as const, word: state.word };
}
