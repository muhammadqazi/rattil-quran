import { GUIDES_REVIEWED } from '@/lib/features';

/**
 * The guide pages. Each exists in English and Arabic
 * only: its main text is written in those two languages, and the Quran's meaning beneath the verses
 * is Pickthall (English) or al-Muyassar (Arabic), both from the site's own data.
 */
export const GUIDE_LANGS = ['en', 'ar'] as const;
export type GuideLang = (typeof GUIDE_LANGS)[number];
export const isGuideLang = (l: string): l is GuideLang => (GUIDE_LANGS as readonly string[]).includes(l);

export const GUIDES = {
  ayatulKursi: '/ayatul-kursi',
  lastTwo: '/last-two-verses-of-al-baqarah',
  kahfFriday: '/surah-al-kahf-friday',
  ramadan: '/ramadan-quran-khatmah',
} as const;
export const GUIDE_PATHS = Object.values(GUIDES);

/** Guide pages that belong to a verse, for the link on that verse's page. */
export function guideForVerse(surah: number, ayah: number): string | null {
  if (!GUIDES_REVIEWED) return null;
  if (surah === 2 && ayah === 255) return GUIDES.ayatulKursi;
  if (surah === 2 && (ayah === 285 || ayah === 286)) return GUIDES.lastTwo;
  if (surah === 18 && (ayah <= 10 || ayah >= 101)) return GUIDES.kahfFriday;
  if (surah === 2 && ayah === 185) return GUIDES.ramadan;
  return null;
}
