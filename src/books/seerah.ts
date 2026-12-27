import SEERAH from '@/assets/data/seerah.json';
import { createPersistedState } from '@/utils/persisted-state';

import { REVIEW_BUILD } from '@/constants/features';

/**
 * The Seerah section, built from content/seerah by scripts/build-seerah.mjs: the timeline of
 * his life ﷺ and the episodes behind its nodes. Every verse and hadith in it was checked at
 * build time against the Quran database and the hadith's Arabic text.
 */

export type VerseRange = { from: string; to: string; label: string };
export type HadithRef = {
  collection: string;
  /** The collection's name, e.g. "Sahih al Bukhari". */
  name: string;
  /** The standard citation number (as on sunnah.com). */
  number: number;
  /** The exact citation, with a letter where several reports share a number (e.g. "162c"). */
  cite: string;
  /** The hadith's index in the app's hadith data, and the book it's in. */
  index: number;
  book: number | undefined;
  grade: string;
  /** The quoted Arabic, exactly as in the source. */
  arabic: string;
};
export type Source =
  | ({ type: 'quran' } & VerseRange)
  | ({ type: 'hadith' } & HadithRef)
  | { type: 'book'; book: string; note: string | null }
  | ({ type: 'tafsir'; tafsir: string; arabic: string } & VerseRange);

export type SeerahEvent = {
  id: string;
  kind: 'event';
  title: string;
  when: string;
  note: string;
  period: string;
  place: string;
  major: boolean;
  route: [string, string] | null;
  verses: VerseRange[];
  sources: Source[];
  episode: boolean;
  draft: boolean;
};
export type SeerahMarker = { id: string; kind: 'marker'; title: string; sources: Source[]; draft: boolean };
export type SeerahNode = SeerahEvent | SeerahMarker;

export type EpisodeBlock =
  | { type: 'text'; text: string }
  | ({ type: 'verses' } & VerseRange)
  | ({ type: 'hadith'; meaning: string } & HadithRef)
  /** A report from a classical book with a weak or missing chain: always shown with its grading. */
  | { type: 'report'; book: string; arabic: string; meaning: string; grading: string };
export type Episode = { title: string; titleAr: string | null; blocks: EpisodeBlock[]; sources: Source[]; draft: boolean };

export type Place = { name: string; x: number; y: number };
export type Thread = { id: string; label?: string; from?: string; to?: string; loop?: string };

/** A Sunnah card: something he ﷺ did, the hadith that show it, and one way to follow it today. */
export type SunnahCard = {
  id: string;
  topic: string;
  title: string;
  hadith: (HadithRef & { meaning: string })[];
  tryToday: string;
  draft: boolean;
};

type SeerahData = {
  sunnahTopics: Record<string, string>;
  sunnah: SunnahCard[];
  periods: Record<string, string>;
  places: Record<string, Place>;
  threads: Thread[];
  nodes: SeerahNode[];
  episodes: Record<string, Episode>;
};

const data = SEERAH as unknown as SeerahData;

// Content waiting for scholarly review is shown in development and review builds only.
const visible = <T extends { draft: boolean }>(item: T) => __DEV__ || REVIEW_BUILD || !item.draft;

export const SEERAH_NODES = data.nodes.filter(visible);
export const SEERAH_PERIODS = data.periods;
export const SEERAH_PLACES = data.places;
export const SEERAH_THREADS = data.threads.filter((t) =>
  [t.from, t.to, t.loop].filter(Boolean).every((id) => SEERAH_NODES.some((n) => n.id === id)),
);
export const seerahAvailable = SEERAH_NODES.length > 0;

export const SUNNAH_CARDS = (data.sunnah ?? []).filter(visible);
export const SUNNAH_TOPICS = Object.entries(data.sunnahTopics ?? {}).filter(([key]) =>
  SUNNAH_CARDS.some((c) => c.topic === key),
);
export const sunnahAvailable = SUNNAH_CARDS.length > 0;

/** The same card all day, a different one tomorrow. */
export function sunnahOfTheDay(date = new Date()): SunnahCard | null {
  if (!SUNNAH_CARDS.length) return null;
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000);
  return SUNNAH_CARDS[day % SUNNAH_CARDS.length];
}

export function seerahEpisode(id: string): Episode | null {
  const e = data.episodes[id];
  return e && visible(e) ? e : null;
}

export const seerahEvent = (id: string) =>
  SEERAH_NODES.find((n): n is SeerahEvent => n.kind === 'event' && n.id === id) ?? null;

/** Nodes that open an episode, in timeline order. */
export const SEERAH_EPISODES = SEERAH_NODES.filter(
  (n): n is SeerahEvent => n.kind === 'event' && n.episode && !!seerahEpisode(n.id),
);

/** Every verse key in a range, e.g. 96:1–3 → ["96:1", "96:2", "96:3"]. */
export function verseKeys(range: VerseRange): string[] {
  const [surah, first] = range.from.split(':').map(Number);
  const last = Number(range.to.split(':')[1]);
  return Array.from({ length: last - first + 1 }, (_, i) => `${surah}:${first + i}`);
}

const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Episodes the reader has opened. */
export const seerahRead = createPersistedState<string[]>('seerah.read', [], isIdList);
/** The timeline node the reader was last looking at, to pick up where they left off. */
export const seerahLastNode = createPersistedState<string | null>(
  'seerah.lastNode',
  null,
  (v): v is string | null => v === null || typeof v === 'string',
);

/** Sunnah cards the reader has marked as practised. */
export const sunnahPractised = createPersistedState<string[]>('sunnah.practised', [], isIdList);

export const sunnahCard = (id: string) => SUNNAH_CARDS.find((c) => c.id === id) ?? null;

export function toggleSunnahPractised(id: string) {
  sunnahPractised.set((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
}

export function markEpisodeRead(id: string) {
  if (!seerahRead.get().includes(id)) seerahRead.set((ids) => [...ids, id]);
}
