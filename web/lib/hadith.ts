import 'server-only';

import data from '@/data/hadith/collections.json';
import keep from '@/data/seo/keep-hadith.json';
import { memo, memoBytes, readJson, readJsonSized } from '@/lib/data';
import { localize, type Locale } from '@/lib/i18n/config';

/** The hadith collections the app carries, built by scripts/build-hadith.mjs from the open Hadith API. */
export type Collection = (typeof data.collections)[number];
export type Book = Collection['books'][number];
export type Hadith = {
  n: number;
  ref: string;
  ar: string;
  /** The meaning in the page's language (English in the data files). */
  en: string;
  grades: { by: string; grade: string }[];
  /** Set when the page's language has no translation of this hadith and the English stands in. */
  english?: boolean;
  /** The dataset has no standard number for it: `ref` is only the running number standing in. */
  noRef?: boolean;
};

export const COLLECTIONS: Collection[] = data.collections;
export const HADITH_NOTICE = data.notice;
/** Hadith shown on one page of a book. */
export const PAGE_SIZE = 40;

const bySlug = new Map(COLLECTIONS.map((c) => [c.slug, c]));
export const findCollection = (slug: string) => bySlug.get(slug);

/**
 * Collection names as readers search for them in scripts other than Latin: the Arabic title for
 * Arabic and Urdu, the usual Russian and Bengali renderings. Latin-script languages use the English one.
 */
const LOCAL_NAMES: Record<string, Record<string, string>> = {
  ru: {
    bukhari: 'Сахих аль-Бухари',
    muslim: 'Сахих Муслим',
    'abu-dawud': 'Сунан Абу Дауда',
    tirmidhi: 'Джами ат-Тирмизи',
    nasai: 'Сунан ан-Насаи',
    'ibn-majah': 'Сунан Ибн Маджа',
    malik: 'Муватта Малика',
    'nawawi-40': 'Сорок хадисов ан-Навави',
    'qudsi-40': 'Сорок хадисов кудси',
    'dehlawi-40': 'Сорок хадисов Шах Валиуллаха',
  },
  bn: {
    bukhari: 'সহীহ বুখারী',
    muslim: 'সহীহ মুসলিম',
    'abu-dawud': 'সুনানে আবু দাউদ',
    tirmidhi: 'জামে আত-তিরমিজি',
    nasai: 'সুনানে নাসায়ী',
    'ibn-majah': 'সুনানে ইবনে মাজাহ',
    malik: 'মুয়াত্তা মালিক',
    'nawawi-40': 'ইমাম নববীর চল্লিশ হাদীস',
    'qudsi-40': 'চল্লিশ হাদীসে কুদসী',
    'dehlawi-40': 'শাহ ওয়ালিউল্লাহর চল্লিশ হাদীস',
  },
};
export const collectionName = (c: Collection, lang: string) =>
  lang === 'ar' || lang === 'ur' ? c.nameAr : (LOCAL_NAMES[lang]?.[c.slug] ?? c.name);
export const findBook = (c: Collection, n: number) => c.books.find((b) => b.n === n);

// Keys are "<slug>/<book>" and "<slug>/<book>.<lang>", the file names under data/hadith.
// Kept by size, not count: a few books are 1–2 MB (see memoBytes).
const MB = 1024 * 1024;
const bookFile = memoBytes(4 * MB, (key) => readJsonSized<Hadith[]>(`data/hadith/${key}.json`));
const translationFile = memoBytes(3 * MB, (key) => readJsonSized<Record<string, string>>(`data/hadith/${key}.json`));

/** Every hadith of one book, in order. */
export const hadithOf = (c: Collection, book: number): Promise<Hadith[]> => bookFile(`${c.slug}/${book}`);

/** A book's hadith with the meaning in `lang` where the dataset has it, English otherwise. */
export async function hadithIn(c: Collection, book: number, lang: string): Promise<Hadith[]> {
  const list = await hadithOf(c, book);
  if (lang === 'en') return list;
  // Arabic readers read the hadith itself; no translation beneath it.
  if (lang === 'ar') return list.map((h) => ({ ...h, en: '' }));
  if (!c.languages.includes(lang)) return list.map((h) => ({ ...h, english: true }));
  const t = await translationFile(`${c.slug}/${book}.${lang}`);
  return list.map((h) => (t[h.n] ? { ...h, en: t[h.n] } : { ...h, english: true }));
}

/** Who compiled a collection and when he died, in the page's words. */
export const compilerLine = (c: Collection, died: string, qudsi: string) =>
  c.compiler ? `${c.compiler} ${died.replace('{y}', String(c.died))}` : qudsi;

/** A hadith by the dataset's number, with the book it sits in and its place there. */
export async function findHadith(c: Collection, n: number, lang = 'en') {
  const book = c.books.find((b) => n >= b.firstN && n <= b.lastN);
  if (!book) return null;
  const list = await hadithIn(c, book.n, lang);
  const i = list.findIndex((h) => h.n === n);
  if (i < 0) return null;
  return { book, list, i, hadith: list[i] };
}

export const pagesOf = (b: Book) => Math.max(1, Math.ceil(b.count / PAGE_SIZE));

export const hadithIndexUrl = '/hadith';
export const collectionUrl = (c: Collection) => `/hadith/${c.slug}`;
export const bookUrl = (c: Collection, book: number, page = 1) => `/hadith/${c.slug}/book/${book}${page > 1 ? `/${page}` : ''}`;
/**
 * A hadith's page, or null when it has none. Most collections are addressed by the dataset's number;
 * a second chain stored after its hadith (402.2, shown as 402t) has no page of its own and links to
 * its hadith's page. Sahih Muslim is addressed by the standard number (/hadith/muslim/810,
 * /hadith/muslim/809a); a hadith there without one in the dataset (noRef) has no page of its own.
 */
export function hadithUrl(c: Collection, h: Pick<Hadith, 'n' | 'ref' | 'noRef'>): string | null {
  if (c.urlBy === 'ref') return h.noRef ? null : `/hadith/${c.slug}/${h.ref}`;
  return `/hadith/${c.slug}/${Math.floor(h.n)}`;
}

/** A hadith on its book's page (the book page that lists it, at its anchor). */
export const inBookUrl = (c: Collection, book: number, i: number, n: number) =>
  `${c.books.length === 1 ? collectionUrl(c) : bookUrl(c, book, Math.floor(i / PAGE_SIZE) + 1)}#h${n}`;

// Standard number → dataset number, for the collections addressed by ref (written by build-hadith).
const refsFile = memo(2, (slug) => readJson<Record<string, number>>(`data/hadith/${slug}/refs.json`));

/**
 * What a hadith address means: the hadith to show, or where to send the reader (a 308), or null for
 * a 404. In Sahih Muslim a standard number wins. Any other number is an old address by the
 * dataset's running number (every one was in the sitemaps) and goes to that hadith's page, or its
 * book page if it has no page. A bare number that is neither, but exists with letters, goes to its
 * first lettered report (3033 → 3033a).
 */
export async function lookupHadith(c: Collection, key: string, lang = 'en') {
  if (c.urlBy !== 'ref') {
    // A second chain (402.2) has no page of its own; its old address goes to its hadith's page.
    if (/^\d+\.\d+$/.test(key)) return { redirect: hadithUrl(c, { n: Number(key), ref: key })! };
    if (!/^\d+$/.test(key)) return null;
    const found = await findHadith(c, Number(key), lang);
    return found ? { found } : null;
  }
  if (!/^\d+[a-z]?$/.test(key)) return null;
  const refs = await refsFile(c.slug);
  if (key in refs) {
    const found = await findHadith(c, refs[key], lang);
    return found ? { found } : null;
  }
  if (!/^\d+$/.test(key)) return null;
  const old = await findHadith(c, Number(key));
  if (old) return { redirect: hadithUrl(c, old.hadith) ?? inBookUrl(c, old.book.n, old.i, old.hadith.n) };
  const lettered = Object.keys(refs)
    .filter((r) => r.length === key.length + 1 && r.startsWith(key) && /[a-z]$/.test(r))
    .sort()[0];
  return lettered ? { redirect: `/hadith/${c.slug}/${lettered}` } : null;
}

/** Whether a dataset number is a hadith of its own (not a second chain like 402.2). */
export const ownNumber = (n: number) => Number.isInteger(n);

/** Whether a collection has its own text in `lang`; elsewhere its pages show the English. */
export const readsIn = (c: Collection, lang: string) => lang === 'en' || lang === 'ar' || c.languages.includes(lang);

/**
 * Single-hadith pages kept in the index (data/seo/keep-hadith.json, filled from Search Console).
 * Every other single-hadith page is noindex, follow and left out of the sitemaps: about 268k pages
 * whose text is on many other sites. Book and collection pages stay indexed.
 */
const KEPT = new Set((keep.paths as string[]).map((p) => p.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '')));

/** Whether a hadith page (its path without the language) is indexed in a language. */
export const hadithIndexed = (c: Collection, path: string, lang: Locale) => readsIn(c, lang) && KEPT.has(localize(lang, path));

/** The kept single-hadith pages of a language's sitemap (paths without the language). */
export const keptHadith = (lang: Locale) =>
  [...KEPT]
    .map((p) => (lang === 'en' ? p : p.startsWith(`/${lang}/`) ? p.slice(lang.length + 1) : ''))
    .filter((p) => {
      const c = /^\/hadith\/([^/]+)\/[^/]+$/.test(p) ? findCollection(p.split('/')[2]) : undefined;
      return c !== undefined && hadithIndexed(c, p, lang);
    });

/** How a grade reads at a glance: sound, good, weak, or something else (fabricated, unknown). */
export function gradeTone(grade: string): 'sahih' | 'hasan' | 'daif' | 'other' {
  const g = grade.toLowerCase();
  if (/(da'?if|da‘if|daif|weak|munkar|shadh|mawdu|fabricat|maudu)/.test(g)) return 'daif';
  if (g.includes('hasan')) return 'hasan';
  if (g.includes('sahih')) return 'sahih';
  return 'other';
}

/** The six books and the Muwatta first, then the short Forty collections. */
export const MAJOR = COLLECTIONS.filter((c) => c.books.length > 1);
export const FORTIES = COLLECTIONS.filter((c) => c.books.length === 1);
