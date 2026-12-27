import { createPersistedState } from '@/utils/persisted-state';
import { createStore } from '@/utils/store';

/** Pages read per day (yyyy-mm-dd → page numbers), kept for the last few months. */
type ReadingLog = Record<string, number[]>;

const KEEP_DAYS = 120;

export const readingLog = createPersistedState<ReadingLog>(
  'readingLog',
  {},
  (v): v is ReadingLog => typeof v === 'object' && v !== null && !Array.isArray(v),
);

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Pages of the current pass that must be read before the last page counts as a khatm. */
const KHATM_MIN_PAGES = 550;

/**
 * Completed readings of the whole Quran, and the pages read in the current pass. Reaching the
 * last page celebrates only when most of the Quran was actually read on the way (so opening
 * An-Nas on its own doesn't).
 */
export const khatm = createPersistedState<{ count: number; pass: number[] }>(
  'khatm',
  { count: 0, pass: [] },
  (v): v is { count: number; pass: number[] } =>
    typeof v === 'object' && v !== null && Array.isArray((v as { pass: unknown }).pass),
);

/** Set when a khatm has just been completed, so the reader can celebrate it. */
export const khatmCelebration = createStore<number | null>(null);

function trackKhatm(page: number) {
  const k = khatm.get();
  const pass = k.pass.includes(page) ? k.pass : [...k.pass, page];
  if (page === 604 && pass.length >= KHATM_MIN_PAGES) {
    khatm.set({ count: k.count + 1, pass: [] });
    khatmCelebration.set(k.count + 1);
  } else if (pass !== k.pass) {
    khatm.set({ ...k, pass });
  }
}

/** Counts a page as read today (the reader calls this after the page has been open a while). */
export function recordPageRead(page: number) {
  trackKhatm(page);
  const today = dayKey(new Date());
  readingLog.set((log) => {
    if (log[today]?.includes(page)) return log;
    const cutoff = dayKey(new Date(Date.now() - KEEP_DAYS * 86_400_000));
    const next: ReadingLog = {};
    for (const [k, v] of Object.entries(log)) if (k >= cutoff) next[k] = v;
    next[today] = [...(log[today] ?? []), page];
    return next;
  });
}

export type ReadingStats = { today: number; week: number; streak: number };

export function readingStats(log: ReadingLog, now = new Date()): ReadingStats {
  const day = (offset: number) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset));
  const today = log[day(0)]?.length ?? 0;
  let week = 0;
  for (let i = 0; i < 7; i++) week += log[day(i)]?.length ?? 0;
  // A streak survives until the end of today even if today hasn't been read yet.
  let streak = 0;
  for (let i = today ? 0 : 1; log[day(i)]?.length; i++) streak++;
  return { today, week, streak };
}

/** Pages to read each day (0 = no goal). */
export const GOAL_OPTIONS = [0, 1, 2, 5, 10, 20] as const;
export const dailyGoal = createPersistedState<number>(
  'dailyGoal',
  0,
  (v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 604,
);
