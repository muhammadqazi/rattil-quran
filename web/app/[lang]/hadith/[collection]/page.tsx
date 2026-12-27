import type { Metadata } from 'next';
import Link from '@/components/link';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';

import { HadithCard, WithSalawat } from '@/components/hadith/hadith-card';
import { COLLECTIONS, bookUrl, compilerLine, findCollection, hadithIn, hadithUrl, collectionName } from '@/lib/hadith';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n, pageMeta } from '@/lib/i18n/server';
import { JsonLd, breadcrumbs } from '@/lib/seo';

export function generateStaticParams() {
  return COLLECTIONS.map((c) => ({ collection: c.slug }));
}

export async function generateMetadata({ params }: PageProps<'/[lang]/hadith/[collection]'>): Promise<Metadata> {
  const c = findCollection((await params).collection);
  if (!c) return {};
  const { lang, t, num } = await getI18n();
  const count = c.books.length > 1 ? fmt(t.hadith.countBooks, { n: num(c.total), books: num(c.books.length) }) : fmt(t.hadith.count, { n: num(c.total) });
  const name = collectionName(c, lang);
  // In Arabic and Urdu the name already is the Arabic title; don't repeat it in brackets.
  const description = fmt(t.hadith.collectionMetaDescription, { name, arabic: c.nameAr, count, language: t.languageName }).replace(
    name === c.nameAr ? ` (${c.nameAr})` : '\u0000',
    '',
  );
  return pageMeta({
    lang,
    path: `/hadith/${c.slug}`,
    title: fmt(t.hadith.collectionMetaTitle, { name: collectionName(c, lang), language: t.languageName }),
    description: `${description} ${compilerLine(c, t.hadith.died, t.hadith.qudsi).replace('ﷺ', '')}.`,
  });
}

async function CollectionContent({ params }: { params: PageProps<'/[lang]/hadith/[collection]'>['params'] }) {
  const c = findCollection((await params).collection);
  if (!c) notFound();
  const { lang, t, href, num } = await getI18n();
  const single = c.books.length === 1;
  const firstBook = await hadithIn(c, c.books[0].n, lang);

  return (
    <div className="px-5">
      <JsonLd
        data={breadcrumbs([
          { name: t.hadith.crumb, path: href('/hadith') },
          { name: collectionName(c, lang), path: href(`/hadith/${c.slug}`) },
        ])}
      />
      <header className="mx-auto max-w-3xl pb-10 pt-12 text-center sm:pt-16">
        <nav aria-label="Breadcrumb" className="text-[14px] text-ink-3">
          <Link href="/hadith" className="hover:text-accent">
            {t.hadith.crumb}
          </Link>
          <span className="mx-2">/</span>
          <span>{collectionName(c, lang)}</span>
        </nav>
        {collectionName(c, lang) === c.nameAr ? (
          // Arabic and Urdu: the calligraphic Arabic title is the page's heading.
          <h1 lang="ar" dir="rtl" className="mt-8 font-naskh text-[clamp(44px,8vw,72px)] leading-[1.5] text-accent">
            {c.nameAr}
          </h1>
        ) : (
          <>
            <p lang="ar" dir="rtl" className="mt-8 font-naskh text-[clamp(44px,8vw,72px)] leading-[1.5] text-accent">
              {c.nameAr}
            </p>
            <h1 className="mt-1 text-[clamp(32px,5vw,48px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{collectionName(c, lang)}</h1>
          </>
        )}
        <p className="mt-3 text-[17px] text-ink-2">
          <WithSalawat text={compilerLine(c, t.hadith.died, t.hadith.qudsi)} />.{' '}
          {single ? fmt(t.hadith.count, { n: num(c.total) }) : fmt(t.hadith.countBooks, { n: num(c.total), books: num(c.books.length) })}.
        </p>
        {c.sahih && (
          <p className="mx-auto mt-5 max-w-xl text-pretty text-[15px] leading-relaxed text-ink-3">
            {t.hadith.sahihNote}
          </p>
        )}
      </header>

      {single ? (
        <div className="mx-auto max-w-3xl">
          {firstBook.map((h) => (
            <HadithCard key={h.n} hadith={h} label={collectionName(c, lang)} href={hadithUrl(c, h) ?? `#h${h.n}`} />
          ))}
        </div>
      ) : (
        <ol className="mx-auto max-w-3xl divide-y divide-hairline border-y border-hairline">
          {c.books.map((b) => (
            <li key={b.n}>
              <Link href={bookUrl(c, b.n)} className="group flex items-center gap-5 py-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-hairline text-[14px] tabular-nums text-ink-2 transition-colors group-hover:border-accent group-hover:text-accent">
                  {b.n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[18px] text-ink transition-colors group-hover:text-ink-2">{b.title}</span>
                  <span className="block text-[14px] tabular-nums text-ink-2">
                    {b.first === b.last ? fmt(t.hadith.single, { n: b.first }) : fmt(t.hadith.range, { first: b.first, last: b.last })}
                  </span>
                </span>
                <span className="shrink-0 text-[14px] tabular-nums text-ink-3">{num(b.count)}</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/**
 * Every collection is prerendered whole; an unknown one is
 * Checked before the Suspense boundary: notFound() inside it comes after the response has started,
 * so an unknown address went out as 200 + noindex (a soft 404) instead of a real 404.
 */
export default async function CollectionPage({ params }: PageProps<'/[lang]/hadith/[collection]'>) {
  if (!findCollection((await params).collection)) notFound();
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <CollectionContent params={params} />
    </Suspense>
  );
}
