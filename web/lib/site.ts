/** Site-wide facts used in metadata, structured data and links. */
export const SITE = {
  name: 'Rattil Quran',
  arabic: 'رتّل القرآن',
  /** Other spellings people search for, given to search engines as the site's alternate names. */
  alternateNames: ['RattilQuran', 'Ratil Quran', 'ratilquran.com', 'رتّل القرآن'],
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ratilquran.com').replace(/\/$/, ''),
  description:
    'Read the Quran with its meaning, listen to beautiful recitation, and keep your prayers on time. A calm, ad-free Quran app for iPhone, iPad, Android and Mac, and a Chrome extension.',
  appStore: 'https://apps.apple.com/app/id6819802177',
  playStore: 'https://play.google.com/store/apps/details?id=app.rattil.quran',
  chromeWebStore: 'https://chromewebstore.google.com/detail/fnbknkeklcgcmppeebmohpfdolfmdjmc',
  email: 'dev@voultrex.com',
  publisher: 'Voultrex',
} as const;

/**
 * When the data behind the Quran and hadith pages last changed, for the sitemaps' lastModified. Set by
 * hand (not the build time: every build is meant to give byte-for-byte the same pages); bump the date
 * when scripts/build-data.mjs or scripts/build-hadith.mjs output changes what a page shows.
 */
export const DATA_UPDATED = { quran: '2026-10-15', hadith: '2026-11-09' } as const;

export const absolute = (path: string) => `${SITE.url}${path.startsWith('/') ? path : `/${path}`}`;
