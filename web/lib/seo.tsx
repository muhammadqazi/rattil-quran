import { LANGUAGES, LOCALES } from './i18n/config';
import { SITE, absolute } from './site';

/** Structured data for search engines, escaped as Next's JSON-LD guide recommends. */
export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

/** The brand behind this site. Voultrex, the company that publishes the app, is its parent. */
export const organization = {
  '@type': 'Organization',
  '@id': `${SITE.url}/#org`,
  name: SITE.name,
  alternateName: [...SITE.alternateNames],
  url: SITE.url,
  email: SITE.email,
  logo: { '@type': 'ImageObject', url: absolute('/icon-512.png'), width: 512, height: 512 },
  // The app's and the extension's store listings.
  sameAs: [SITE.appStore, SITE.playStore, SITE.chromeWebStore],
  parentOrganization: { '@type': 'Organization', name: SITE.publisher, email: SITE.email },
};

/** The site itself, with every spelling of its name, for the site name Google shows in results. */
export const website = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE.url}/#website`,
  url: SITE.url,
  name: SITE.name,
  alternateName: [...SITE.alternateNames],
  publisher: { '@id': `${SITE.url}/#org` },
};

/** The app's screens (public/screens, the 600 px WebP of each), in the order the home page shows them. */
const SCREENS = ['home-light', 'reader', 'verses', 'tafsir', 'player', 'prayer', 'mosques', 'share'].map((s) => absolute(`/screens/${s}.webp`));
/** Every language the app and the site speak. */
const LANGUAGE_TAGS = LOCALES.map((l) => LANGUAGES[l].tag);

export function breadcrumbs(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absolute(it.path) })),
  };
}

export const mobileApp = {
  '@context': 'https://schema.org',
  '@type': 'MobileApplication',
  name: SITE.name,
  alternateName: [...SITE.alternateNames],
  description: SITE.description,
  operatingSystem: 'iOS, iPadOS, macOS, Android',
  applicationCategory: 'ReferenceApplication',
  inLanguage: LANGUAGE_TAGS,
  image: absolute('/icon-512.png'),
  screenshot: SCREENS,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  installUrl: [SITE.appStore, SITE.playStore],
  // No aggregateRating: the app has no ratings yet, and Google requires real ones.
  publisher: organization,
};

/** The Chrome extension: the Quran, recitations and prayer times in the browser's toolbar. */
export const chromeExtension = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: `${SITE.name} for Chrome`,
  description: 'The Quran in Arabic, recitations, word meanings and tafsir, and prayer times with reminders, in the Chrome toolbar.',
  operatingSystem: 'Chrome',
  applicationCategory: 'BrowserApplication',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  installUrl: SITE.chromeWebStore,
  publisher: organization,
};
