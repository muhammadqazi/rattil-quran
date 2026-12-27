import { useEffect, useState } from 'react';

import { getCachedText, setCachedText } from '@/data/user-db';
import { t } from '@/i18n';
import { createPersistedState } from '@/utils/persisted-state';

/** Tafsir books served by the Quran.com API, fetched per verse on demand and kept offline. */
export const TAFSIRS = [
  { id: 169, name: 'Ibn Kathir (abridged)', language: 'en' },
  { id: 168, name: "Ma'arif al-Qur'an", language: 'en' },
  { id: 16, name: 'التفسير الميسر', language: 'ar' },
  { id: 91, name: 'تفسير السعدي', language: 'ar' },
  { id: 14, name: 'تفسير ابن كثير', language: 'ar' },
  { id: 15, name: 'تفسير الطبري', language: 'ar' },
  { id: 90, name: 'تفسير القرطبي', language: 'ar' },
  { id: 94, name: 'تفسير البغوي', language: 'ar' },
] as const;

export type TafsirId = (typeof TAFSIRS)[number]['id'];

export const preferredTafsir = createPersistedState<TafsirId>(
  'tafsir',
  169,
  (v): v is TafsirId => TAFSIRS.some((t) => t.id === v),
);

export type TafsirBlock = { type: 'heading' | 'text'; text: string; arabic: boolean };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);

const isMostlyArabic = (s: string) => {
  const letters = s.replace(/[\s\d\p{P}]/gu, '');
  if (!letters) return false;
  const arabic = letters.match(/[؀-ۿ]/g)?.length ?? 0;
  return arabic / letters.length > 0.5;
};

/** Kept in English in the offline cache (entries already saved use it); shown translated. */
const EXPLAINED_TOGETHER = /^Explained together with verses ([\d:, ]+)\.$/;

/** Turns the API's light HTML (headings and paragraphs) into plain blocks. */
export function parseTafsirHtml(html: string): TafsirBlock[] {
  const blocks: TafsirBlock[] = [];
  const parts = html
    .replace(/<br\s*\/?>/gi, '\n')
    .split(/(<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>|<p[^>]*>[\s\S]*?<\/p>)/i);
  for (const part of parts) {
    const heading = /^<h[1-6]/i.test(part);
    const text = decode(part.replace(/<[^>]+>/g, ''))
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (!text) continue;
    // The note fetchTafsir stores for a verse explained with its group, in the app's language.
    const together = EXPLAINED_TOGETHER.exec(text);
    if (together) blocks.push({ type: 'text', text: t('common.tafsir.explainedTogether', { verses: together[1] }), arabic: false });
    else blocks.push({ type: heading ? 'heading' : 'text', text, arabic: isMostlyArabic(text) });
  }
  return blocks;
}

async function fetchTafsir(id: TafsirId, verseKey: string): Promise<string> {
  const res = await fetch(`https://api.quran.com/api/v4/tafsirs/${id}/by_ayah/${verseKey}`);
  if (!res.ok) throw new Error(`Tafsir request failed (${res.status})`);
  const json = (await res.json()) as { tafsir?: { text?: string; verses?: Record<string, unknown> } };
  const text = json.tafsir?.text ?? '';
  // Some books explain a group of verses once; the other verses of the group come back empty.
  const group = Object.keys(json.tafsir?.verses ?? {});
  return text || (group.length > 1 ? `<p>Explained together with verses ${group.join(', ')}.</p>` : '');
}

type TafsirState =
  | { status: 'loading' }
  | { status: 'ready'; blocks: TafsirBlock[] }
  | { status: 'error'; retry: () => void };

/** The tafsir of one verse: from the offline cache when present, otherwise downloaded once. */
export function useTafsir(id: TafsirId, verseKey: string): TafsirState {
  const source = `tafsir:${id}`;
  const cached = getCachedText(source, verseKey);
  const [fetched, setFetched] = useState<{ item: string; html?: string; failed?: boolean }>({ item: '' });
  const [attempt, setAttempt] = useState(0);
  const item = `${id}/${verseKey}`;

  useEffect(() => {
    if (cached !== null) return;
    let live = true;
    fetchTafsir(id, verseKey).then(
      (html) => {
        setCachedText(source, verseKey, html);
        if (live) setFetched({ item, html });
      },
      () => live && setFetched({ item, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [cached, id, verseKey, source, item, attempt]);

  const html = cached ?? (fetched.item === item ? fetched.html : undefined);
  if (html !== undefined) return { status: 'ready', blocks: parseTafsirHtml(html) };
  if (fetched.item === item && fetched.failed) {
    return {
      status: 'error',
      retry: () => {
        setFetched({ item: '' });
        setAttempt((a) => a + 1);
      },
    };
  }
  return { status: 'loading' };
}
