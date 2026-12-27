import { getCachedText, setCachedText } from '@/data/user-db';
import type { TafsirId } from '@/data/tafsir';

const PAGE = 50;

/**
 * A surah's tafsir, 50 verses at a time. Each verse is cached on its own, sharing the cache
 * the verse sheet uses, so anything read once is available offline in both places.
 */
export async function loadTafsirPage(id: TafsirId, surah: number, verses: number, page: number) {
  const from = (page - 1) * PAGE + 1;
  const to = Math.min(page * PAGE, verses);
  const source = `tafsir:${id}`;
  const keys = Array.from({ length: to - from + 1 }, (_, i) => `${surah}:${from + i}`);
  const cached = keys.map((k) => getCachedText(source, k));
  if (cached.every((c) => c !== null)) {
    return { items: keys.map((k, i) => ({ key: k, html: cached[i]! })), hasMore: to < verses };
  }

  const res = await fetch(`https://api.quran.com/api/v4/tafsirs/${id}/by_chapter/${surah}?per_page=${PAGE}&page=${page}`);
  if (!res.ok) throw new Error(`Tafsir request failed (${res.status})`);
  const json = (await res.json()) as { tafsirs: { verse_key: string; text: string }[] };
  const byKey = new Map(json.tafsirs.map((t) => [t.verse_key, t.text ?? '']));
  const items = keys.map((k) => {
    const html = byKey.get(k) ?? '';
    setCachedText(source, k, html);
    return { key: k, html };
  });
  return { items, hasMore: to < verses };
}
