import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound, permanentRedirect } from 'next/navigation';

import { ReaderSettings } from '@/components/quran/reader-settings';
import { COLLECTIONS, PAGE_SIZE, bookUrl, collectionUrl, compilerLine, findBook, findCollection, hadithIn, hadithUrl, pagesOf, collectionName, readsIn } from '@/lib/hadith';
import { LOCALES } from '@/lib/i18n/config';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n, getLang, pageMeta } from '@/lib/i18n/server';
import { JsonLd, breadcrumbs } from '@/lib/seo';

import { HadithCard } from './hadith-card';

type Where = { collection: string; book: string; page?: string };

function resolve({ collection, book, page = '1' }: Where) {
  const c = findCollection(collection);
  const n = Number(book);
  const p = Number(page);
  if (!c || !/^\d+$/.test(book) || !/^\d+$/.test(page)) return null;
  const b = findBook(c, n);
  if (!b || p < 1 || p > pagesOf(b)) return null;
  return { c, b, p };
}

/** Whether a book (and page) exists, for the page to 404 before it starts streaming. */
export const bookExists = (where: Where) => resolve(where) !== null;

/**
 * Every page of every book in English (`page` left out for a book's first page). Other languages
 * build each collection's first book and render the rest on their first visit.
 */
export async function bookParams(withPages: boolean) {
  if ((await getLang()) !== 'en') {
    const c = COLLECTIONS[0];
    const long = c.books.find((b) => pagesOf(b) > 1) ?? c.books[0];
    return withPages ? [{ collection: c.slug, book: String(long.n), page: '2' }] : [{ collection: c.slug, book: String(c.books[0].n) }];
  }
  return COLLECTIONS.filter((c) => c.books.length > 1).flatMap((c) =>
    c.books.flatMap((b) =>
      withPages
        ? Array.from({ length: pagesOf(b) - 1 }, (_, i) => ({ collection: c.slug, book: String(b.n), page: String(i + 2) }))
        : [{ collection: c.slug, book: String(b.n) }],
    ),
  );
}

export async function bookMetadata(where: Where): Promise<Metadata> {
  const r = resolve(where);
  if (!r) return {};
  const { lang, t, num } = await getI18n();
  const { c, b, p } = r;
  const description = fmt(t.hadith.bookMetaDescription, { title: b.title, n: b.n, name: collectionName(c, lang), first: b.first, last: b.last, language: t.languageName });
  return pageMeta({
    lang,
    path: bookUrl(c, b.n, p),
    title: fmt(p > 1 ? t.hadith.bookMetaTitlePage : t.hadith.bookMetaTitle, { name: collectionName(c, lang), n: b.n, title: b.title, p }),
    description: `${description} ${fmt(t.hadith.count, { n: num(b.count) })}. ${compilerLine(c, t.hadith.died, t.hadith.qudsi).replace('ﷺ', '')}.`,
    // Without a translation in this language the book shows the English: the English page is the original.
    english: !readsIn(c, lang),
    // hreflang only to the language versions with their own text (the others are noindex).
    languages: LOCALES.filter((l) => readsIn(c, l)),
  });
}

export async function BookView({ where }: { where: Where }) {
  const r = resolve(where);
  if (!r) notFound();
  const { lang, t, href } = await getI18n();
  const { c, b, p } = r;
  if (where.page === '1') permanentRedirect(href(bookUrl(c, b.n)));

  const list = await hadithIn(c, b.n, lang);
  const pages = pagesOf(b);
  const shown = list.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);
  const i = c.books.indexOf(b);
  const prevBook = c.books[i - 1];
  const nextBook = c.books[i + 1];

  return (
    <div className="px-5">
      <JsonLd
        data={breadcrumbs([
          { name: t.hadith.crumb, path: href('/hadith') },
          { name: collectionName(c, lang), path: href(collectionUrl(c)) },
          { name: b.title, path: href(bookUrl(c, b.n)) },
        ])}
      />
      <header className="mx-auto max-w-3xl pb-10 pt-12 text-center sm:pt-16">
        <nav aria-label="Breadcrumb" className="text-[14px] text-ink-3">
          <Link href="/hadith" className="hover:text-accent">
            {t.hadith.crumb}
          </Link>
          <span className="mx-2">/</span>
          <Link href={collectionUrl(c)} className="hover:text-accent">
            {collectionName(c, lang)}
          </Link>
          <span className="mx-2">/</span>
          <span>{fmt(t.hadith.book, { n: b.n })}</span>
        </nav>
        <h1 className="mt-6 text-balance text-[clamp(30px,4.6vw,44px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{b.title}</h1>
        <p className="mt-3 text-[16px] tabular-nums text-ink-2">
          {fmt(pages > 1 ? t.hadith.bookLinePage : t.hadith.bookLine, { n: b.n, name: collectionName(c, lang), first: b.first, last: b.last, p, pages })}
        </p>
      </header>

      <ReaderSettings modes={false} />

      <div className="mx-auto mt-4 max-w-3xl">
        {shown.map((h) => (
          <HadithCard key={h.n} hadith={h} label={collectionName(c, lang)} href={hadithUrl(c, h) ?? `#h${h.n}`} />
        ))}

        {pages > 1 && (
          <nav aria-label={t.hadith.pages} className="mt-10 flex flex-wrap items-center justify-center gap-2">
            {Array.from({ length: pages }, (_, k) => k + 1).map((k) => (
              <Link
                key={k}
                href={bookUrl(c, b.n, k)}
                aria-current={k === p ? 'page' : undefined}
                className={`grid size-10 place-items-center rounded-full border text-[14px] tabular-nums transition-colors ${
                  k === p ? 'border-accent bg-accent text-on-accent' : 'border-hairline text-ink-2 hover:border-accent hover:text-accent'
                }`}>
                {k}
              </Link>
            ))}
          </nav>
        )}

        <nav aria-label={t.hadith.otherBooks} className="mt-14 grid gap-3 sm:grid-cols-2">
          {prevBook ? (
            <Link href={bookUrl(c, prevBook.n)} className="rounded-2xl border border-hairline p-5 transition-colors hover:border-accent">
              <span className="block text-[13px] text-ink-3">{t.hadith.previousBook}</span>
              <span className="mt-1 block text-[18px] text-ink">
                {prevBook.n}. {prevBook.title}
              </span>
            </Link>
          ) : (
            <span />
          )}
          {nextBook && (
            <Link href={bookUrl(c, nextBook.n)} className="rounded-2xl border border-hairline p-5 text-end transition-colors hover:border-accent">
              <span className="block text-[13px] text-ink-3">{t.hadith.nextBook}</span>
              <span className="mt-1 block text-[18px] text-ink">
                {nextBook.n}. {nextBook.title}
              </span>
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}
