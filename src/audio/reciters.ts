import { useEffect, useState } from 'react';

import { getCachedText, setCachedText } from '@/data/user-db';
import { t, type Key } from '@/i18n';
import { createPersistedState } from '@/utils/persisted-state';

/**
 * Reciters come from two open catalogues:
 * - Quran.com (QDC): surah recordings with per-verse timings, so the mushaf can follow along.
 * - mp3quran.net: 200+ reciters and riwayat, surah recordings without timings.
 */
export type Reciter = {
  /** Stable id: `qdc:<n>` or `mp3:<moshaf id>`. */
  id: string;
  name: string;
  /** Style or riwaya, e.g. "Murattal" or "Rewayat Warsh A'n Nafi". */
  style: string;
  timed: boolean;
  /** For mp3quran: the folder holding `001.mp3` … `114.mp3`. */
  server?: string;
  /** Surahs this reciter has recorded (all 114 when absent). */
  surahs?: number[];
};

/** A Quran.com reciter; the style (Murattal, Mujawwad…) is in the app's language, read when shown. */
const timed = (id: string, name: string, style: 'murattal' | 'mujawwad' | 'muallim'): Reciter => ({
  id,
  name,
  get style() {
    return t(`common.reciterStyle.${style}` as Key);
  },
  timed: true,
});

/** Quran.com recitations with verse timings (from /api/qdc/audio/reciters). Sheikh ash-Shuraim first and default. */
export const TIMED_RECITERS: Reciter[] = [
  timed('qdc:10', "Sa'ud ash-Shuraim", 'murattal'),
  timed('qdc:7', 'Mishary Alafasy', 'murattal'),
  timed('qdc:2', 'AbdulBaset AbdulSamad', 'murattal'),
  timed('qdc:1', 'AbdulBaset AbdulSamad', 'mujawwad'),
  timed('qdc:3', 'Abdur-Rahman as-Sudais', 'murattal'),
  timed('qdc:4', 'Abu Bakr al-Shatri', 'murattal'),
  timed('qdc:5', 'Hani ar-Rifai', 'murattal'),
  timed('qdc:6', 'Mahmoud Khalil Al-Husary', 'murattal'),
  timed('qdc:12', 'Mahmoud Khalil Al-Husary', 'muallim'),
  timed('qdc:9', 'Mohamed Siddiq al-Minshawi', 'murattal'),
  timed('qdc:97', 'Yasser Ad-Dussary', 'murattal'),
  timed('qdc:161', 'Khalifah Al-Tunaiji', 'murattal'),
];

export const DEFAULT_RECITER = TIMED_RECITERS[0];

export const preferredReciterId = createPersistedState<string>(
  'reciter',
  DEFAULT_RECITER.id,
  (v): v is string => typeof v === 'string' && /^(qdc|mp3):\d+$/.test(v),
);

// ---- mp3quran catalogue (downloaded once a week, kept offline) -----------------------------

const CATALOG_SOURCE = 'catalog';
const CATALOG_ITEM = 'mp3quran-v3';
const CATALOG_MAX_AGE = 7 * 24 * 3600 * 1000;

type Mp3QuranResponse = {
  reciters: {
    id: number;
    name: string;
    moshaf: { id: number; name: string; server: string; surah_list: string }[];
  }[];
};

const tidyStyle = (s: string) => s.replace(/^Rewayat /, '').replace(/ - /g, ' · ');

function parseCatalog(json: string): Reciter[] {
  const data = JSON.parse(json) as Mp3QuranResponse;
  const list: Reciter[] = [];
  for (const r of data.reciters) {
    for (const m of r.moshaf) {
      list.push({
        id: `mp3:${m.id}`,
        name: r.name.trim(),
        style: tidyStyle(m.name),
        timed: false,
        server: m.server,
        surahs: m.surah_list.split(',').map(Number).filter(Boolean),
      });
    }
  }
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

let catalog: Reciter[] | null = null;
let catalogTask: Promise<Reciter[]> | null = null;

/** The mp3quran reciters, from the offline copy when fresh enough, otherwise downloaded. */
export function loadMoreReciters(): Promise<Reciter[]> {
  if (catalog) return Promise.resolve(catalog);
  if (catalogTask) return catalogTask;
  catalogTask = (async () => {
    const cached = getCachedText(CATALOG_SOURCE, CATALOG_ITEM);
    const cachedAt = Number(getCachedText(CATALOG_SOURCE, `${CATALOG_ITEM}:at`) ?? 0);
    if (cached && Date.now() - cachedAt < CATALOG_MAX_AGE) return (catalog = parseCatalog(cached));
    try {
      const res = await fetch('https://mp3quran.net/api/v3/reciters?language=eng');
      if (!res.ok) throw new Error(`Reciters request failed (${res.status})`);
      const json = await res.text();
      const parsed = parseCatalog(json);
      setCachedText(CATALOG_SOURCE, CATALOG_ITEM, json);
      setCachedText(CATALOG_SOURCE, `${CATALOG_ITEM}:at`, String(Date.now()));
      return (catalog = parsed);
    } catch (err) {
      if (cached) return (catalog = parseCatalog(cached));
      throw err;
    }
  })().finally(() => {
    catalogTask = null;
  });
  return catalogTask;
}

export function findReciter(id: string): Reciter | undefined {
  return TIMED_RECITERS.find((r) => r.id === id) ?? catalog?.find((r) => r.id === id);
}

/** All reciters; the mp3quran part arrives once downloaded (or from the offline copy). */
export function useReciters(): { timed: Reciter[]; more: Reciter[] | null; failed: boolean; retry: () => void } {
  const [state, setState] = useState<{ more: Reciter[] | null; failed: boolean }>({ more: catalog, failed: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadMoreReciters().then(
      (more) => live && setState({ more, failed: false }),
      () => live && setState({ more: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [attempt]);
  return { timed: TIMED_RECITERS, more: state.more, failed: state.failed, retry: () => setAttempt((a) => a + 1) };
}

/** Resolves a reciter id even before the catalogue loaded (mp3 ids need it). */
export async function resolveReciter(id: string): Promise<Reciter> {
  const found = findReciter(id);
  if (found) return found;
  if (id.startsWith('mp3:')) {
    const more = await loadMoreReciters();
    const r = more.find((x) => x.id === id);
    if (r) return r;
  }
  return DEFAULT_RECITER;
}
