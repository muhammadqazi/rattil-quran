import type { Metadata } from 'next';
import Link from '@/components/link';
import { Suspense } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';

import { Grades, WithSalawat } from '@/components/hadith/hadith-card';
import { RubElHizb } from '@/components/rub-el-hizb';
import { COLLECTIONS, bookUrl, collectionUrl, findCollection, hadithIndexed, hadithOf, hadithUrl, inBookUrl, lookupHadith, collectionName, ownNumber } from '@/lib/hadith';
import { LOCALES, isLocale, localize } from '@/lib/i18n/config';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n, getLang, pageMeta } from '@/lib/i18n/server';
import { excerpt } from '@/lib/quran';
import { JsonLd, breadcrumbs } from '@/lib/seo';
import { absolute } from '@/lib/site';

/**
 * In English, the Forty collections and the opening hadith of each book are prerendered; every
 * other hadith (and every hadith in other languages) renders on its first visit and is kept.
 */
export async function generateStaticParams() {
  if ((await getLang()) !== 'en') return [{ collection: 'nawawi-40', hadith: '1' }];
  const byRef = await Promise.all(
    COLLECTIONS.filter((c) => c.urlBy === 'ref').flatMap((c) =>
      // Addressed by the standard number: each book's first hadith that has one.
      c.books.map(async (b) => ({ collection: c.slug, hadith: (await hadithOf(c, b.n)).find((h) => !h.noRef)?.ref })),
    ),
  );
  return [
    ...COLLECTIONS.filter((c) => c.urlBy !== 'ref').flatMap((c) =>
      c.books.length === 1
        ? Array.from({ length: c.books[0].count }, (_, i) => ({ collection: c.slug, hadith: String(c.books[0].firstN + i) }))
        : c.books.map((b) => ({ collection: c.slug, hadith: String(b.firstN) })),
    ),
    ...byRef.filter((p): p is { collection: string; hadith: string } => !!p.hadith),
  ];
}

async function resolve(params: PageProps<'/[lang]/hadith/[collection]/[hadith]'>['params']) {
  const { lang, collection, hadith } = await params;
  const c = findCollection(collection);
  if (!c) return null;
  // Old addresses (a second chain like 402.2, or Sahih Muslim by its running number) are 308s.
  const r = await lookupHadith(c, hadith, lang);
  if (r?.redirect) permanentRedirect(localize(isLocale(lang) ? lang : 'en', r.redirect));
  if (!r?.found || !hadithUrl(c, r.found.hadith)) return null;
  return { c, ...r.found };
}

export async function generateMetadata({ params }: PageProps<'/[lang]/hadith/[collection]/[hadith]'>): Promise<Metadata> {
  const r = await resolve(params);
  if (!r) return {};
  const { lang, t } = await getI18n();
  const { c, book, hadith } = r;
  const path = hadithUrl(c, hadith)!;
  const name = `${collectionName(c, lang)} ${hadith.ref}`;
  // Book titles exist only in English, so a language with its own translation leads with the hadith's
  // words. Arabic has no translation and the Arabic text opens with the chain of narrators, so its
  // title is the collection, number and book (the same goes for a page showing the English).
  const opening = lang !== 'en' && hadith.en && !hadith.english ? excerpt(hadith.en, Math.max(30, 64 - name.length)) : '';
  const title =
    opening ? `${name}: ${opening}`
    : c.books.length === 1 ? name
    : lang === 'ar' ? `${name}، ${fmt(t.hadith.book, { n: book.n })}`
    : `${name}, ${book.title}`;
  return pageMeta({
    lang,
    path,
    title,
    description: hadith.en || hadith.ar,
    ownImage: true,
    // Without its own translation the page shows the English: the English page is the original.
    english: lang !== 'en' && !!hadith.english,
    // Single hadith are indexed only where kept (data/seo/keep-hadith.json), so hreflang lists only
    // the kept language versions with their own text.
    noindex: !hadithIndexed(c, path, lang),
    languages: LOCALES.filter((l) => hadithIndexed(c, path, l)),
  });
}

async function HadithContent({ params }: { params: PageProps<'/[lang]/hadith/[collection]/[hadith]'>['params'] }) {
  const r = await resolve(params);
  if (!r) notFound();
  const { lang, t, href } = await getI18n();
  const { c, book, list, i, hadith } = r;
  // Second chains (402.2) and Muslim hadith without a standard number have no page of their own,
  // so the arrows step over them.
  const hasPage = (h: (typeof list)[number]) => ownNumber(h.n) && hadithUrl(c, h) !== null;
  const prev = list.slice(0, i).findLast(hasPage);
  const next = list.slice(i + 1).find(hasPage);
  const single = c.books.length === 1;
  const inBook = inBookUrl(c, book.n, i, hadith.n);
  const url = hadithUrl(c, hadith)!;

  return (
    <div className="px-5">
      <JsonLd
        data={[
          breadcrumbs([
            { name: t.hadith.crumb, path: href('/hadith') },
            { name: collectionName(c, lang), path: href(collectionUrl(c)) },
            ...(single ? [] : [{ name: book.title, path: href(bookUrl(c, book.n)) }]),
            { name: `${collectionName(c, lang)} ${hadith.ref}`, path: href(url) },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Quotation',
            name: `${collectionName(c, lang)} ${hadith.ref}`,
            text: hadith.ar || hadith.en,
            inLanguage: 'ar',
            url: absolute(href(url)),
            isPartOf: { '@type': 'Book', name: collectionName(c, lang), alternateName: c.nameAr, url: absolute(href(collectionUrl(c))) },
            ...(hadith.en ? { workTranslation: { '@type': 'CreativeWork', inLanguage: hadith.english ? 'en' : lang, text: hadith.en } } : {}),
          },
        ]}
      />

      <div className="mx-auto max-w-3xl pt-12 sm:pt-16">
        <nav aria-label="Breadcrumb" className="text-center text-[14px] text-ink-3">
          <Link href="/hadith" className="hover:text-accent">
            {t.hadith.crumb}
          </Link>
          <span className="mx-2">/</span>
          <Link href={collectionUrl(c)} className="hover:text-accent">
            {collectionName(c, lang)}
          </Link>
          {!single && (
            <>
              <span className="mx-2">/</span>
              <Link href={bookUrl(c, book.n)} className="hover:text-accent">
                {fmt(t.hadith.book, { n: book.n })}
              </Link>
            </>
          )}
        </nav>

        <h1 className="mt-6 text-center text-[clamp(28px,4.4vw,40px)] leading-tight tracking-[-0.02em] text-ink font-semibold">
          {collectionName(c, lang)} {hadith.ref}
        </h1>
        {!single && <p className="mt-2 text-center text-[15px] text-ink-2">{book.title}</p>}

        <figure className="relative mt-12 overflow-hidden rounded-[20px] border border-hairline bg-surface px-6 py-10 sm:px-12 sm:py-12">
          <RubElHizb className="pointer-events-none absolute -end-16 -top-16 size-56 text-accent opacity-[0.08]" />
          {hadith.ar && (
            <blockquote lang="ar" dir="rtl" className="relative font-naskh text-[calc(clamp(21px,2.6vw,25px)*var(--ar))] leading-[2.1] text-ink">
              {hadith.ar}
            </blockquote>
          )}
          {hadith.en && (
            <figcaption className="relative mt-8 border-t border-hairline pt-8">
              <p lang={hadith.english ? 'en' : undefined} className="text-pretty text-[clamp(17px,2.2vw,19px)] leading-[1.75] text-translation">
                <WithSalawat text={hadith.en} />
              </p>
              {hadith.english && <p className="mt-3 text-[13px] text-ink-3">{fmt(t.hadith.inEnglish, { language: t.languageName })}</p>}
            </figcaption>
          )}
        </figure>

        {hadith.grades.length > 0 ? (
          <div className="mt-6 flex flex-col items-center gap-3">
            <p className="text-[13px] text-ink-3">{t.hadith.grades}</p>
            <Grades grades={hadith.grades} />
          </div>
        ) : (
          c.sahih && <p className="mt-6 text-center text-[14px] text-ink-3">{fmt(t.hadith.sahihShort, { name: collectionName(c, lang) })}</p>
        )}

        <nav aria-label={t.hadith.neighbours} className="mt-10 flex items-center justify-between gap-4 text-[15px]">
          {prev ? (
            <Link href={hadithUrl(c, prev)!} className="rounded-full border border-hairline px-4 py-2 tabular-nums text-ink-2 hover:border-accent hover:text-accent">
              {fmt(t.hadith.single, { n: prev.ref })}
            </Link>
          ) : (
            <span />
          )}
          <Link href={inBook} className="text-ink-2 underline decoration-hairline underline-offset-4 hover:text-accent">
            {single ? fmt(t.hadith.readAll, { name: collectionName(c, lang) }) : t.hadith.readInBook}
          </Link>
          {next ? (
            <Link href={hadithUrl(c, next)!} className="rounded-full border border-hairline px-4 py-2 tabular-nums text-ink-2 hover:border-accent hover:text-accent">
              {fmt(t.hadith.single, { n: next.ref })}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </div>
    </div>
  );
}

/**
 * An unknown collection or hadith number is
 * Checked before the Suspense boundary: notFound() inside it comes after the response has started,
 * so an unknown address went out as 200 + noindex (a soft 404) instead of a real 404.
 * (The book files are memoised, so the second resolve is cheap.)
 */
export default async function HadithPage({ params }: PageProps<'/[lang]/hadith/[collection]/[hadith]'>) {
  if (!(await resolve(params))) notFound();
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <HadithContent params={params} />
    </Suspense>
  );
}
