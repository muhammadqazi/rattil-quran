import { Directory, File, Paths } from 'expo-file-system';

import type { Reciter } from '@/audio/reciters';
import { getCachedText, setCachedText } from '@/data/user-db';
import { createStore } from '@/utils/store';

/** When each verse starts and ends in a surah recording, in seconds, with its words' timings. */
export type VerseTiming = {
  key: string;
  from: number;
  to: number;
  /** Each word as [position in the verse (1-based), from, to], in seconds. */
  words?: [number, number, number][];
};

export type Track = { uri: string; remote: string; timings: VerseTiming[] | null };

const pad3 = (n: number) => String(n).padStart(3, '0');

async function qdcTrack(qdcId: number, surah: number): Promise<{ url: string; timings: VerseTiming[] }> {
  // The address plus verse and word timings (v2 added the words).
  const source = 'qdc-track-v2';
  const item = `${qdcId}:${surah}`;
  const cached = getCachedText(source, item);
  if (cached) return JSON.parse(cached) as { url: string; timings: VerseTiming[] };

  const res = await fetch(
    `https://api.qurancdn.com/api/qdc/audio/reciters/${qdcId}/audio_files?chapter=${surah}&segments=true`,
  );
  if (!res.ok) throw new Error(`Audio request failed (${res.status})`);
  const file = (
    (await res.json()) as {
      audio_files?: {
        audio_url: string;
        verse_timings?: {
          verse_key: string;
          timestamp_from: number;
          timestamp_to: number;
          segments?: number[][];
        }[];
      }[];
    }
  ).audio_files?.[0];
  if (!file) throw new Error('No recording for this surah');
  const track = {
    url: file.audio_url,
    timings: (file.verse_timings ?? []).map((t) => ({
      key: t.verse_key,
      from: t.timestamp_from / 1000,
      to: t.timestamp_to / 1000,
      // Segments are [word, from ms, to ms]; some recordings carry partial or malformed rows.
      words: (t.segments ?? [])
        .filter((g) => g.length >= 3 && g.every((n) => Number.isFinite(n)) && g[2] > g[1])
        .map((g) => [g[0], g[1] / 1000, g[2] / 1000] as [number, number, number]),
    })),
  };
  setCachedText(source, item, JSON.stringify(track));
  return track;
}

// ---- Offline copies --------------------------------------------------------------------------

const safe = (id: string) => id.replace(/[^a-z0-9]+/gi, '-');
const reciterDir = (reciterId: string) => new Directory(Paths.document, 'audio', safe(reciterId));
const surahFile = (reciterId: string, surah: number) => new File(reciterDir(reciterId), `${pad3(surah)}.mp3`);

/** Bumped whenever a download finishes or is removed, so lists can re-render. */
export const downloadsVersion = createStore(0);
/** Surahs being downloaded right now, as `reciterId/surah`. */
export const activeDownloads = createStore<ReadonlySet<string>>(new Set());

export const isDownloaded = (reciterId: string, surah: number) => surahFile(reciterId, surah).exists;

export function downloadedSurahs(reciterId: string): number[] {
  const dir = reciterDir(reciterId);
  if (!dir.exists) return [];
  return dir
    .list()
    .filter((f): f is File => f instanceof File && /^\d{3}\.mp3$/.test(f.name))
    .map((f) => Number(f.name.slice(0, 3)))
    .sort((a, b) => a - b);
}

export function downloadedBytes(reciterId: string): number {
  const dir = reciterDir(reciterId);
  if (!dir.exists) return 0;
  return dir.list().reduce((sum, f) => sum + (f instanceof File ? (f.size ?? 0) : 0), 0);
}

/** Reciters that have at least one surah saved on the device. */
export function reciterIdsWithDownloads(): string[] {
  const root = new Directory(Paths.document, 'audio');
  if (!root.exists) return [];
  return root
    .list()
    .filter((d): d is Directory => d instanceof Directory && d.list().length > 0)
    .map((d) => d.name.replace(/^(qdc|mp3)-/, '$1:'));
}

export async function downloadSurah(reciter: Reciter, surah: number) {
  const key = `${reciter.id}/${surah}`;
  if (activeDownloads.get().has(key) || isDownloaded(reciter.id, surah)) return;
  activeDownloads.set((s) => new Set(s).add(key));
  try {
    const { remote } = await resolveTrack(reciter, surah);
    const dir = reciterDir(reciter.id);
    if (!dir.exists) dir.create({ intermediates: true });
    const tmp = new File(dir, `${pad3(surah)}.part`);
    if (tmp.exists) tmp.delete();
    await File.downloadFileAsync(remote, tmp);
    tmp.move(surahFile(reciter.id, surah));
  } finally {
    activeDownloads.set((s) => {
      const next = new Set(s);
      next.delete(key);
      return next;
    });
    downloadsVersion.set((v) => v + 1);
  }
}

export function deleteSurah(reciterId: string, surah: number) {
  const f = surahFile(reciterId, surah);
  if (f.exists) f.delete();
  downloadsVersion.set((v) => v + 1);
}

export function deleteReciterDownloads(reciterId: string) {
  const dir = reciterDir(reciterId);
  if (dir.exists) dir.delete();
  downloadsVersion.set((v) => v + 1);
}

/** Where to play a surah from (the offline copy when there is one) and its verse timings. */
export async function resolveTrack(reciter: Reciter, surah: number): Promise<Track> {
  let remote: string;
  let timings: VerseTiming[] | null = null;
  if (reciter.id.startsWith('qdc:')) {
    const t = await qdcTrack(Number(reciter.id.slice(4)), surah);
    remote = t.url;
    timings = t.timings.length ? t.timings : null;
  } else {
    if (!reciter.server) throw new Error('Unknown reciter');
    remote = `${reciter.server}${pad3(surah)}.mp3`;
  }
  const local = surahFile(reciter.id, surah);
  return { uri: local.exists ? local.uri : remote, remote, timings };
}

/** Total size of every offline recitation. */
export function allDownloadedBytes(): number {
  return reciterIdsWithDownloads().reduce((sum, id) => sum + downloadedBytes(id), 0);
}

export function deleteAllDownloads() {
  const root = new Directory(Paths.document, 'audio');
  if (root.exists) root.delete();
  downloadsVersion.set((v) => v + 1);
}
