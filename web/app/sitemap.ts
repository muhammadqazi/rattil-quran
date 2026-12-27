import type { MetadataRoute } from 'next';

import { publishedPosts } from '@/lib/posts';
import { CITIES } from '@/lib/prayer';
import { COLLECTIONS, bookUrl, collectionUrl, keptHadith, pagesOf, readsIn } from '@/lib/hadith';
import { JUZ, SURAHS } from '@/lib/quran';
import { LOCALES, isEnglishOnly, isLocale, localize, type Locale } from '@/lib/i18n/config';
import { DATA_UPDATED, absolute } from '@/lib/site';
import { GUIDES_REVIEWED } from '@/lib/features';
import { GUIDE_PATHS, isGuideLang } from '@/lib/guide-routes';

/** One sitemap per language (/sitemap/en.xml, /sitemap/fr.xml…), each under the 50,000-URL limit. */
export function generateSitemaps() {
  return LOCALES.map((id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const id = await props.id;
  const lang: Locale = isLocale(id) ? id : 'en';
  const posts = lang === 'en' ? await publishedPosts() : [];
  const page = (
    path: string,
    priority: number,
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] = 'monthly',
    lastModified?: string,
  ) => ({
    url: absolute(localize(lang, path)),
    ...(lastModified ? { lastModified } : {}),
    priority,
    changeFrequency,
  });
  // Pages built from the Quran and hadith data carry the date that data last changed (lib/site.ts).
  const quran = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] = 'monthly') =>
    page(path, priority, changeFrequency, DATA_UPDATED.quran);
  const hadith = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] = 'monthly') =>
    page(path, priority, changeFrequency, DATA_UPDATED.hadith);
  // English-only sections are listed once, in the English sitemap.
  const all = [
    page('/', 1, 'weekly'),
    quran('/quran', 0.9, 'monthly'),
    quran('/juz', 0.7),
    page('/prayer-times', 0.8, 'daily'),
    page('/nearby-mosques', 0.7),
    page('/tools', 0.6),
    ...['qibla', 'tasbih', 'hijri', 'zakat', 'khatmah'].map((t) => page(`/tools/${t}`, 0.6, t === 'hijri' ? 'daily' : 'monthly')),
    page('/blog', 0.6, 'weekly'),
    ...posts.map((p) => ({ url: absolute(`/blog/${p.slug}`), lastModified: p.updatedAt, priority: 0.6, changeFrequency: 'monthly' as MetadataRoute.Sitemap[number]['changeFrequency'] })),
    page('/support', 0.3),
    page('/mosques/add', 0.4),
    page('/report', 0.3),
    page('/contact', 0.3),
    page('/sources', 0.3),
    page('/privacy', 0.2, 'yearly'),
    page('/terms', 0.2, 'yearly'),
    ...SURAHS.map((s) => quran(`/quran/${s.slug}`, 0.8)),
    ...JUZ.map((j) => quran(`/juz/${j.n}`, 0.6)),
    // The guide pages exist in English and Arabic only, and are listed once the reviewer has approved them.
    ...(GUIDES_REVIEWED && isGuideLang(lang) ? GUIDE_PATHS.map((p) => page(p, 0.7)) : []),
    ...CITIES.map((c) => page(`/prayer-times/${c.slug}`, 0.7, 'daily')),
    ...SURAHS.flatMap((s) => Array.from({ length: s.verses }, (_, i) => quran(`/quran/${s.slug}/${i + 1}`, 0.5, 'yearly'))),
    hadith('/hadith', 0.8),
    ...COLLECTIONS.map((c) => hadith(collectionUrl(c), 0.7)),
    // Book pages only in the languages the collection is translated into: elsewhere they show the
    // English and point to the English page.
    ...COLLECTIONS.filter((c) => c.books.length > 1 && readsIn(c, lang)).flatMap((c) =>
      c.books.flatMap((b) => Array.from({ length: pagesOf(b) }, (_, i) => hadith(bookUrl(c, b.n, i + 1), 0.5))),
    ),
    // Single hadith pages are noindex except the kept ones (data/seo/keep-hadith.json).
    ...keptHadith(lang).map((p) => hadith(p, 0.4, 'yearly')),
  ];
  return lang === 'en' ? all : all.filter((e) => !isEnglishOnly(new URL(e.url).pathname.replace(`/${lang}`, '') || '/'));
}
