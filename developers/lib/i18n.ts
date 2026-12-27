/**
 * The site's two languages. English keeps the plain addresses (/docs/quickstart, served from
 * app/[lang] as /en/docs/quickstart by a rewrite in next.config.ts); Arabic lives under /ar.
 * Shared by server and client code.
 */
export const LOCALES = ['en', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

export const LANGUAGES: Record<Locale, { name: string; dir: 'ltr' | 'rtl'; og: string }> = {
  en: { name: 'English', dir: 'ltr', og: 'en_GB' },
  ar: { name: 'العربية', dir: 'rtl', og: 'ar' },
};

/** A string in both languages. */
export type Tr = Record<Locale, string>;

export const isLocale = (s: unknown): s is Locale => typeof s === 'string' && (LOCALES as readonly string[]).includes(s);

/**
 * A path without its language: "/ar/docs/errors" → "/docs/errors". Also drops "/en", which is how a
 * prerendered English page sees its own address while it is built (the browser sees the plain one).
 */
export function stripLang(pathname: string): string {
  const m = pathname.match(/^\/(en|ar)(?=\/|$)/);
  if (!m) return pathname || '/';
  return pathname.slice(m[0].length) || '/';
}

/** The language of a path: "/ar/…" is Arabic, everything else English. */
export const langOf = (pathname: string): Locale => (/^\/ar(?:\/|$)/.test(pathname) ? 'ar' : 'en');

/** A site path in a language: "/docs/errors#x" → "/ar/docs/errors#x". External links pass through. */
export function localize(lang: Locale, href: string): string {
  if (lang === DEFAULT_LOCALE || !href.startsWith('/') || href.startsWith('//')) return href;
  return href === '/' ? '/ar' : href.startsWith('/#') ? `/ar${href.slice(1)}` : `/ar${href}`;
}

/** The same page in the other language, from the current pathname (with or without a prefix). */
export const switchPath = (pathname: string, to: Locale) => localize(to, stripLang(pathname));

/** canonical and hreflang for a page that exists in both languages. `path` is the English one. */
export function alternates(lang: Locale, path: string) {
  return {
    canonical: localize(lang, path),
    languages: { en: path, ar: localize('ar', path), 'x-default': path },
  };
}
