import HISN from '@/assets/data/hisn.json';
import { t, type Key } from '@/i18n';
import { createPersistedState } from '@/utils/persisted-state';

/** Hisn al-Muslim (Fortress of the Muslim) by Sa'id al-Qahtani, bundled offline. */
export type Dhikr = { id: number; ar: string; tr: string; en: string; repeat: number };
export type AthkarChapter = { id: number; title: string; titleAr: string; items: Dhikr[] };

export const CHAPTERS = HISN as AthkarChapter[];

export const chapterById = (id: number) => CHAPTERS.find((c) => c.id === id);

const featured = (id: number, key: Key, labelAr: string, icon: FeaturedIcon) => ({
  id,
  /** In the app's language, read when shown. */
  get label() {
    return t(key);
  },
  labelAr,
  icon,
});
type FeaturedIcon = 'weather-sunset-up' | 'weather-night' | 'mosque' | 'sleep' | 'alarm';

/** The daily collections shown first. */
export const FEATURED: { id: number; readonly label: string; labelAr: string; icon: FeaturedIcon }[] = [
  featured(27, 'prayer.athkar.featured.morningEvening', 'أذكار الصباح والمساء', 'weather-sunset-up'),
  featured(25, 'prayer.athkar.featured.afterPrayer', 'أذكار بعد الصلاة', 'mosque'),
  featured(28, 'prayer.athkar.featured.beforeSleep', 'أذكار النوم', 'sleep'),
  featured(1, 'prayer.athkar.featured.waking', 'أذكار الاستيقاظ', 'alarm'),
];

const today = () => new Date().toDateString();

/** Counts tapped today per dhikr, reset each new day. */
export const athkarProgress = createPersistedState<{ day: string; counts: Record<string, number> }>(
  'athkarProgress',
  { day: today(), counts: {} },
  (v): v is { day: string; counts: Record<string, number> } =>
    typeof v === 'object' && v !== null && typeof (v as { day: unknown }).day === 'string',
);

export function countFor(chapter: number, item: number): number {
  const p = athkarProgress.get();
  return p.day === today() ? (p.counts[`${chapter}:${item}`] ?? 0) : 0;
}

export function tapDhikr(chapter: number, item: number, max: number) {
  athkarProgress.set((p) => {
    const counts = p.day === today() ? { ...p.counts } : {};
    const key = `${chapter}:${item}`;
    counts[key] = Math.min((counts[key] ?? 0) + 1, max);
    return { day: today(), counts };
  });
}

export function resetChapter(chapter: number) {
  athkarProgress.set((p) => {
    const counts = Object.fromEntries(Object.entries(p.counts).filter(([k]) => !k.startsWith(`${chapter}:`)));
    return { day: today(), counts };
  });
}
