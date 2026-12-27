/**
 * The site's languages. English lives at the root (/quran); every other language under its code
 * (/fr/quran). Shared by server and client code, so it holds no strings beyond names.
 */
export const LOCALES = ['en', 'ar', 'ur', 'fr', 'es', 'de', 'ru', 'id', 'tr', 'bn', 'ms'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'en';

/** Each language in its own name, for the switcher, and its BCP 47 tag for <html lang> and hreflang. */
export const LANGUAGES: Record<Locale, { name: string; english: string; tag: string; dir: 'ltr' | 'rtl' }> = {
  en: { name: 'English', english: 'English', tag: 'en', dir: 'ltr' },
  ar: { name: 'العربية', english: 'Arabic', tag: 'ar', dir: 'rtl' },
  ur: { name: 'اردو', english: 'Urdu', tag: 'ur', dir: 'rtl' },
  fr: { name: 'Français', english: 'French', tag: 'fr', dir: 'ltr' },
  es: { name: 'Español', english: 'Spanish', tag: 'es', dir: 'ltr' },
  de: { name: 'Deutsch', english: 'German', tag: 'de', dir: 'ltr' },
  ru: { name: 'Русский', english: 'Russian', tag: 'ru', dir: 'ltr' },
  id: { name: 'Bahasa Indonesia', english: 'Indonesian', tag: 'id', dir: 'ltr' },
  tr: { name: 'Türkçe', english: 'Turkish', tag: 'tr', dir: 'ltr' },
  bn: { name: 'বাংলা', english: 'Bengali', tag: 'bn', dir: 'ltr' },
  ms: { name: 'Bahasa Melayu', english: 'Malay', tag: 'ms', dir: 'ltr' },
};

export const isLocale = (s: string): s is Locale => (LOCALES as readonly string[]).includes(s);

/**
 * Sections that are in English only for now (articles, accounts, legal pages, prayer times, the
 * tasbih and zakat tools, and the forms: /mosques/add, /report, /contact). The tools hub, Qibla,
 * khatmah and Hijri pages are in every language.
 * Links to them never take a language prefix, and /fr/blog redirects to /blog (next.config.ts).
 */
export const ENGLISH_ONLY = ['/blog', '/dashboard', '/sign-in', '/sign-up', '/privacy', '/terms', '/support', '/sources', '/tools/tasbih', '/tools/zakat', '/prayer-times', '/mosques', '/report', '/contact'];
export const isEnglishOnly = (path: string) => ENGLISH_ONLY.some((p) => path === p || path.startsWith(`${p}/`));

/** A site path in a language: "/quran" → "/fr/quran". Hashes, queries and external links pass through. */
export function localize(lang: Locale, href: string): string {
  if (lang === DEFAULT_LOCALE || !href.startsWith('/') || href.startsWith('//')) return href;
  const path = href.split(/[?#]/)[0];
  if (isEnglishOnly(path)) return href;
  return href === '/' ? `/${lang}` : `/${lang}${href.startsWith('/#') ? href.slice(1) : href}`;
}

/** The same page in another language, from the current pathname (which may carry a prefix). */
export function switchPath(pathname: string, to: Locale): string {
  const parts = pathname.split('/');
  const rest = isLocale(parts[1]) ? `/${parts.slice(2).join('/')}` : pathname;
  const path = rest === '' ? '/' : rest;
  // An English-only page has no other-language twin; its home page is the nearest thing.
  if (to !== DEFAULT_LOCALE && isEnglishOnly(path)) return localize(to, '/');
  return localize(to, path);
}
