import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { lang } from 'next/root-params';

import { SITE } from '@/lib/site';

import { DEFAULT_LOCALE, LANGUAGES, LOCALES, isLocale, localize, type Locale } from './config';
import type { Dict } from './dictionaries/en';

const dictionaries: Record<Locale, () => Promise<Dict>> = {
  en: () => import('./dictionaries/en').then((m) => m.en),
  ar: () => import('./dictionaries/ar').then((m) => m.ar),
  ur: () => import('./dictionaries/ur').then((m) => m.ur),
  fr: () => import('./dictionaries/fr').then((m) => m.fr),
  es: () => import('./dictionaries/es').then((m) => m.es),
  de: () => import('./dictionaries/de').then((m) => m.de),
  ru: () => import('./dictionaries/ru').then((m) => m.ru),
  id: () => import('./dictionaries/id').then((m) => m.id),
  tr: () => import('./dictionaries/tr').then((m) => m.tr),
  bn: () => import('./dictionaries/bn').then((m) => m.bn),
  ms: () => import('./dictionaries/ms').then((m) => m.ms),
};

/** The page's language, from the [lang] root segment; anything else is a 404. */
export async function getLang(): Promise<Locale> {
  const l = await lang();
  if (!isLocale(l)) notFound();
  return l;
}

/** The page's language with its words, and helpers bound to it. */
export async function getI18n() {
  const l = await getLang();
  const t = await dictionaries[l]();
  return {
    lang: l,
    t,
    /** The language's own name in English-facing copy ("French"), or in its own words ("français"). */
    language: t.languageName,
    href: (path: string) => localize(l, path),
    num: (n: number) => n.toLocaleString(LANGUAGES[l].tag),
  };
}

/**
 * canonical + hreflang. By default the page exists in every language; `locales` limits the hreflang
 * list to the language versions that are indexed (a version that is noindex or points its canonical
 * elsewhere must not be listed). x-default is the English page, listed when English is. With no indexed version at all
 * (an empty list) the page has only its canonical.
 */
export function alternates(lang: Locale, path: string, locales: readonly Locale[] = LOCALES) {
  if (locales.length === 0) return { canonical: localize(lang, path) };
  return {
    canonical: localize(lang, path),
    languages: {
      ...Object.fromEntries(locales.map((l) => [LANGUAGES[l].tag, localize(l, path)])),
      // x-default is the English page, so only when the English version is listed (indexed) too.
      ...(locales.includes(DEFAULT_LOCALE) ? { 'x-default': localize(DEFAULT_LOCALE, path) } : {}),
    },
  };
}

/** The brand after a page title: Arabic and Urdu readers search for it in Arabic script (رتّل). */
export const brandName = (lang: Locale) => (lang === 'ar' || lang === 'ur' ? SITE.arabic : SITE.name);
/** Clip to a search-result-sized description at a word boundary. */
const clip = (s: string, max = 158) => (s.length <= max ? s : `${s.slice(0, s.slice(0, max).lastIndexOf(' '))}…`);

/**
 * A page's full metadata in one place, so every page carries the same set: a title that fits a
 * search result (the " | Rattil Quran" suffix, in Arabic script on ar and ur, is dropped when it
 * would push past ~65 characters),
 * a clipped description, canonical + hreflang, and complete Open Graph (a page-level openGraph
 * replaces the layout's, so type, locale and url are always set here).
 * `ownImage`: the route has its own opengraph-image file; otherwise the site's card is used.
 * `english`: an English-only page (no language versions). On a language site (lang ≠ en) it marks a
 * page that only shows the English, because the text isn't translated into that language: it points
 * to the English page and is kept out of the index (still followed), so Google doesn't see thousands
 * of near-copies of the English pages.
 * `languages`: the language versions to list as hreflang alternates (default: all).
 * `noindex`: keep this page out of the index (still followed), with its own canonical.
 */
export function pageMeta({
  lang,
  path,
  title,
  description,
  ownImage = false,
  english = false,
  languages,
  noindex = false,
}: {
  lang: Locale;
  path: string;
  title: string;
  description: string;
  ownImage?: boolean;
  english?: boolean;
  languages?: readonly Locale[];
  noindex?: boolean;
}): Metadata {
  const desc = clip(description);
  const url = english ? path : localize(lang, path);
  return {
    title: title.length + ` | ${brandName(lang)}`.length > 65 ? { absolute: title } : title,
    description: desc,
    alternates: english ? { canonical: path } : alternates(lang, path, languages),
    ...((english && lang !== 'en') || noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      type: 'website',
      siteName: 'Rattil Quran',
      locale: LANGUAGES[lang].tag,
      url,
      title,
      description: desc,
      ...(ownImage ? {} : { images: [{ url: `/${lang}/opengraph-image`, width: 1200, height: 630, alt: 'Rattil Quran' }] }),
    },
  };
}
