import { TOTAL_PAGES } from '@/data/quran-db';
import { t } from '@/i18n';
import { createPersistedState } from '@/utils/persisted-state';

/** A plan to complete the Quran in a set number of days, read in equal daily portions of pages. */
export type KhatmahPlan = {
  days: number;
  startedOn: string; // yyyy-mm-dd
  /** Days whose portion is marked done, as indexes (0 = first day). */
  done: number[];
};

/** Plan lengths; `label` is in the app's language, read when shown. */
export const PLAN_LENGTHS = ([3, 7, 10, 15, 30, 60] as const).map((days) => ({
  days,
  get label() {
    return t(`prayer.khatmah.length.${days}`);
  },
}));

export const khatmah = createPersistedState<KhatmahPlan | null>(
  'khatmah',
  null,
  (v): v is KhatmahPlan | null => v === null || (typeof v === 'object' && Array.isArray((v as KhatmahPlan).done)),
);

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Starts a plan of `days` days, from today or from a given day (e.g. the first of Ramadan). */
export function startKhatmah(days: number, from: Date = new Date()) {
  khatmah.set({ days, startedOn: iso(from), done: [] });
}

/** Pages [from, to] for a day of the plan. */
export function portion(plan: KhatmahPlan, day: number): { from: number; to: number } {
  const from = Math.floor((day * TOTAL_PAGES) / plan.days) + 1;
  const to = Math.floor(((day + 1) * TOTAL_PAGES) / plan.days);
  return { from, to };
}

/** Which day of the plan today is (0-based), clamped to the plan. */
export function todayIndex(plan: KhatmahPlan): number {
  const [y, m, d] = plan.startedOn.split('-').map(Number);
  const start = new Date(y, m - 1, d);
  const now = new Date();
  const diff = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - start.getTime()) / 86_400_000);
  return Math.min(Math.max(diff, 0), plan.days - 1);
}

export function toggleDay(day: number) {
  khatmah.set((p) =>
    p ? { ...p, done: p.done.includes(day) ? p.done.filter((x) => x !== day) : [...p.done, day].sort((a, b) => a - b) } : p,
  );
}
