/**
 * Website features that are built but switched off for now. Set NEXT_PUBLIC_ACCOUNTS=on to bring
 * back sign-in, bookmarks, the dashboard and the writing / review tools.
 */
export const ACCOUNTS = process.env.NEXT_PUBLIC_ACCOUNTS === 'on';

/**
 * The guide pages (/ayatul-kursi, /last-two-verses-of-al-baqarah, /surah-al-kahf-friday,
 * /ramadan-quran-khatmah, in English and Arabic) and the virtues and Friday blocks on surah pages
 * wait for the scholar's review. While false the guide pages are `noindex, follow`, left out of the
 * sitemaps, and nothing on the site links to them; the surah info facts (data only) show as usual.
 * Set to true once the reviewer has approved them (lib/guides.ts holds every citation).
 */
export const GUIDES_REVIEWED = false;
