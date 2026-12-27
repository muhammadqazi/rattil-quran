import * as Font from 'expo-font';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { TOTAL_PAGES } from '@/data/quran-db';
import { createStore } from '@/utils/store';

/** Font family registered for each page's KFGQPC V2 glyph font. */
export const pageFontFamily = (page: number) => `QPC-P${page}`;

/** Pages whose fonts ship inside the app, so the first pages render instantly offline. */
const BUNDLED: Record<number, number> = {
  1: require('@/assets/fonts/qpc-v2/p1.ttf'),
  2: require('@/assets/fonts/qpc-v2/p2.ttf'),
};

/** KFGQPC V2 page fonts from Quran Foundation's documented font URL (their terms cover caching these). */
const fontUrl = (page: number) => `https://verses.quran.foundation/fonts/quran/hafs/v2/ttf/p${page}.ttf`;

const fontDir = () => new Directory(Paths.document, 'fonts', 'qpc-v2');

const loading = new Map<number, Promise<void>>();

/** Downloads to a temporary file first, so an interrupted download never leaves a broken font. */
async function downloadFontFile(page: number, file: File) {
  const tmp = new File(fontDir(), `p${page}.${Date.now()}-${Math.random().toString(36).slice(2)}.part`);
  try {
    await File.downloadFileAsync(fontUrl(page), tmp);
    if (file.exists) tmp.delete();
    else tmp.move(file);
  } catch (err) {
    if (tmp.exists) tmp.delete();
    if (!file.exists) throw err;
  }
}

/**
 * expo-font's registry of loaded fonts isn't safe to change from several calls at once (on iOS
 * it can abort the app), so every font registration in the app goes through here, one at a time.
 * Downloads still run in parallel; only the quick registration step is queued.
 */
type FontJob = { family: string; source: Font.FontSource; done: (err?: unknown) => void };
const urgent: FontJob[] = [];
const background: FontJob[] = [];
let draining = false;

async function drain() {
  if (draining) return;
  draining = true;
  while (urgent.length || background.length) {
    // Whatever's on screen goes first; the bulk registration at launch waits behind it.
    const job = (urgent.shift() ?? background.shift())!;
    try {
      if (!Font.isLoaded(job.family)) await Font.loadAsync({ [job.family]: job.source });
      job.done();
    } catch (err) {
      job.done(err);
    }
  }
  draining = false;
}

/** Moves a font already waiting in the background queue to the front. */
function promote(family: string) {
  const i = background.findIndex((j) => j.family === family);
  if (i >= 0) urgent.unshift(...background.splice(i, 1));
}

export function registerFont(family: string, source: Font.FontSource, priority: 'urgent' | 'background' = 'urgent') {
  if (Font.isLoaded(family)) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    (priority === 'urgent' ? urgent : background).push({ family, source, done: (err) => (err ? reject(err) : resolve()) });
    drain();
  });
}

/** `useFonts` for one font, registered through the shared queue; true once it's ready. */
export function useRegisteredFont(family: string, source: Font.FontSource): boolean {
  const [ready, setReady] = useState(() => Font.isLoaded(family));
  useEffect(() => {
    if (ready) return;
    let live = true;
    registerFont(family, source).then(
      () => live && setReady(true),
      () => live && setReady(true),
    );
    return () => {
      live = false;
    };
  }, [family, ready, source]);
  return ready;
}

/** Ensures the page's font is downloaded (once, cached on disk) and registered. */
export function loadPageFont(page: number, priority: 'urgent' | 'background' = 'urgent'): Promise<void> {
  const family = pageFontFamily(page);
  if (Font.isLoaded(family)) return Promise.resolve();
  const existing = loading.get(page);
  if (existing) {
    if (priority === 'urgent') promote(family);
    return existing;
  }

  const task = (async () => {
    if (BUNDLED[page]) {
      await registerFont(family, BUNDLED[page], priority);
      return;
    }
    const dir = fontDir();
    if (!dir.exists) dir.create({ intermediates: true });
    const file = new File(dir, `p${page}.ttf`);
    if (!file.exists) await downloadFontFile(page, file);
    await registerFont(family, file.uri, priority);
  })().catch((err) => {
    loading.delete(page);
    throw err;
  });

  loading.set(page, task);
  return task;
}

/** Warms the fonts of the pages around `page` so turning pages never waits on the network. */
let prefetchQueue: number[] = [];
let prefetching = false;

/**
 * Gets the pages around `page` into memory ahead of a swipe, one at a time, nearest first and
 * favouring the reading direction (next page, previous page, then outward). A new call
 * replaces the queue, so after a page turn the new neighbours come first.
 */
export function prefetchPageFonts(page: number, radius = 2) {
  const order: number[] = [];
  for (let d = 1; d <= radius; d++) {
    order.push(page + d);
    if (d <= Math.ceil(radius / 2) + 1) order.push(page - d);
  }
  prefetchQueue = order.filter((p) => p >= 1 && p <= TOTAL_PAGES && !Font.isLoaded(pageFontFamily(p)));
  if (prefetching) return;
  prefetching = true;
  (async () => {
    while (prefetchQueue.length) {
      const p = prefetchQueue.shift()!;
      await loadPageFont(p).catch(() => {});
    }
    prefetching = false;
  })();
}

export type PageFontState = 'loading' | 'ready' | 'error';

/** Loads the font for `page` and reports when it's ready to draw. */
export function usePageFont(page: number): { state: PageFontState; retry: () => void } {
  const family = pageFontFamily(page);
  const [attempt, setAttempt] = useState(0);
  const [outcome, setOutcome] = useState<{ page: number; attempt: number; state: PageFontState } | null>(null);

  useEffect(() => {
    if (Font.isLoaded(family)) return;
    let active = true;
    loadPageFont(page).then(
      () => active && setOutcome({ page, attempt, state: 'ready' }),
      () => active && setOutcome({ page, attempt, state: 'error' }),
    );
    return () => {
      active = false;
    };
  }, [family, page, attempt]);

  // Already-registered fonts are ready immediately; otherwise use this attempt's outcome.
  const state: PageFontState = Font.isLoaded(family)
    ? 'ready'
    : outcome && outcome.page === page && outcome.attempt === attempt
      ? outcome.state
      : 'loading';

  return { state, retry: () => setAttempt((a) => a + 1) };
}

// ---- Whole-mushaf download -----------------------------------------------------------------

export type MushafDownload = { state: 'idle' | 'running' | 'done' | 'error'; done: number; total: number };

/** Progress of "download the whole mushaf", shared by Settings and the Quran tab. */
export const mushafDownload = createStore<MushafDownload>({ state: 'idle', done: 0, total: TOTAL_PAGES });

const isOnDevice = (page: number) => Boolean(BUNDLED[page]) || new File(fontDir(), `p${page}.ttf`).exists;

/** How many pages can be drawn without the internet. */
export function pagesOnDevice(): number {
  let n = 0;
  for (let p = 1; p <= TOTAL_PAGES; p++) if (isOnDevice(p)) n++;
  return n;
}

let stopRequested = false;

/** Removes half-downloaded files left behind when the app was closed mid-download. */
function removeStalePartials(dir: Directory) {
  const cutoff = Date.now() - 2 * 60_000;
  for (const entry of dir.list()) {
    if (!(entry instanceof File) || !entry.name.endsWith('.part')) continue;
    try {
      if ((entry.info().modificationTime ?? 0) < cutoff) entry.delete();
    } catch {
      // Still being written or already gone.
    }
  }
}

type Handoff = { page: number; task: LegacyFS.DownloadResumable };

/**
 * Downloads every page font not yet on the device, as fast as possible while the app is open
 * (direct downloads, several at once). When the app goes to the background, the pages still
 * to fetch are handed to iOS's background transfer service so they keep downloading; when it
 * comes back they are taken back into the fast path. Progress is reported a few times a
 * second, not per file, so the app stays responsive.
 */
export async function downloadWholeMushaf() {
  if (mushafDownload.get().state === 'running') return;
  stopRequested = false;
  const dir = fontDir();
  if (!dir.exists) dir.create({ intermediates: true });
  removeStalePartials(dir);
  const queue = Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1).filter((p) => !isOnDevice(p));
  let done = TOTAL_PAGES - queue.length;
  let failures = 0;
  mushafDownload.set({ state: 'running', done, total: TOTAL_PAGES });
  const tick = setInterval(() => mushafDownload.set({ state: 'running', done, total: TOTAL_PAGES }), 600);

  let inBackground = false;
  let handoffs: Handoff[] = [];
  const handedOff: Promise<void>[] = [];

  const handOff = () => {
    if (Platform.OS !== 'ios') return; // Android keeps running the fast path in the background.
    inBackground = true;
    const pages = queue.splice(0);
    for (const page of pages) {
      const final = new File(dir, `p${page}.ttf`);
      const task = LegacyFS.createDownloadResumable(fontUrl(page), final.uri, {
        sessionType: LegacyFS.FileSystemSessionType.BACKGROUND,
      });
      handoffs.push({ page, task });
      handedOff.push(
        task.downloadAsync().then(
          (res) => {
            if (res?.status === 200) done++;
          },
          () => {},
        ),
      );
    }
  };

  const takeBack = async () => {
    inBackground = false;
    const pending = handoffs;
    handoffs = [];
    for (const { page, task } of pending) {
      if (isOnDevice(page)) continue;
      await task.cancelAsync().catch(() => {});
      const final = new File(dir, `p${page}.ttf`);
      if (final.exists && (final.size ?? 0) === 0) final.delete();
      if (!isOnDevice(page)) queue.push(page);
    }
    startWorkers();
  };

  const worker = async () => {
    while (queue.length && !stopRequested && !inBackground) {
      const page = queue.shift()!;
      try {
        const file = new File(dir, `p${page}.ttf`);
        if (!file.exists) await downloadFontFile(page, file);
        done++;
      } catch {
        failures++;
        if (failures > 30) stopRequested = true;
        else queue.push(page);
      }
    }
  };
  let running: Promise<unknown> = Promise.resolve();
  const startWorkers = () => {
    running = Promise.all(Array.from({ length: 10 }, worker));
  };

  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'background' && !inBackground) handOff();
    else if (state === 'active' && inBackground) takeBack();
  });

  startWorkers();
  // Wait until the fast path has drained the queue and nothing is left with the system.
  for (;;) {
    await running;
    await Promise.all(handedOff.splice(0));
    if ((queue.length === 0 && handoffs.length === 0 && !inBackground) || stopRequested) break;
    if (inBackground) await new Promise((r) => setTimeout(r, 1000));
    else if (queue.length) startWorkers();
    else if (handoffs.length === 0) break;
    else await new Promise((r) => setTimeout(r, 1000));
  }
  sub.remove();
  clearInterval(tick);
  done = TOTAL_PAGES - Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1).filter((p) => !isOnDevice(p)).length;
  mushafDownload.set({
    state: done >= TOTAL_PAGES ? 'done' : failures ? 'error' : 'idle',
    done,
    total: TOTAL_PAGES,
  });
}

export function pauseWholeMushaf() {
  stopRequested = true;
}

/**
 * Gets a page's font into memory before its screen opens, so the page appears already drawn
 * instead of blank for a moment. Waits at most `maxWaitMs` (a page still downloading shows
 * its loading state as before).
 */
export function readyPage(page: number, maxWaitMs = 600): Promise<void> {
  if (Font.isLoaded(pageFontFamily(page))) return Promise.resolve();
  return Promise.race([
    loadPageFont(page).catch(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, maxWaitMs)),
  ]);
}

let registering = false;

/**
 * Registers every downloaded page with the system in the background, nearest to `startPage`
 * first. Registration is file-backed (iOS reads the font only when it draws), so after this
 * every page and surah opens instantly with nothing to load.
 */
export async function registerDownloadedPages(startPage: number) {
  if (registering) return;
  registering = true;
  try {
    const order = Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1).sort(
      (a, b) => Math.abs(a - startPage) - Math.abs(b - startPage),
    );
    const todo = order.filter((p) => !Font.isLoaded(pageFontFamily(p)) && isOnDevice(p));
    let next = 0;
    const worker = async () => {
      while (next < todo.length) {
        const p = todo[next++];
        await loadPageFont(p, 'background').catch(() => {});
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  } finally {
    registering = false;
  }
}
