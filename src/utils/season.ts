import { toHijri } from '@/tools/hijri';
import { createStore } from '@/utils/store';

/** Development only: preview Friday or the stages of Ramadan without waiting for the calendar. */
export const SEASON_PREVIEWS = ['none', 'friday', 'before-ramadan', 'ramadan', 'last-ten', 'eid'] as const;
export type SeasonPreview = (typeof SEASON_PREVIEWS)[number];
export const seasonPreview = createStore<SeasonPreview>('none');

/** Whether today is Friday, and the day of Ramadan (1–30) when it's Ramadan. */
export function seasonOf(now: Date, preview = seasonPreview.get()) {
  const hijri = toHijri(now);
  const friday = preview === 'friday' || (preview === 'none' && now.getDay() === 5);
  const ramadanDay =
    preview === 'ramadan'
      ? 12
      : preview === 'last-ten'
        ? 25
        : preview === 'none' && hijri.month === 9
          ? Math.min(Math.max(hijri.day, 1), 30)
          : null;
  return { friday, ramadanDay };
}
