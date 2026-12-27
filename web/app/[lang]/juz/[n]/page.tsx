import type { Metadata } from 'next';
import Link from '@/components/link';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';

import { ReaderSettings } from '@/components/quran/reader-settings';
import { VerseList } from '@/components/quran/verse';
import { BISMILLAH, JUZ, SURAHS, juzVerses, openingOf, surahUrl , nameIn } from '@/lib/quran';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n, pageMeta } from '@/lib/i18n/server';
import { JsonLd, breadcrumbs } from '@/lib/seo';

export function generateStaticParams() {
  return JUZ.map((j) => ({ n: String(j.n) }));
}

const juzOf = async (params: PageProps<'/[lang]/juz/[n]'>['params']) => JUZ[Number((await params).n) - 1];

export async function generateMetadata({ params }: PageProps<'/[lang]/juz/[n]'>): Promise<Metadata> {
  const j = await juzOf(params);
  if (!j) return {};
  const { lang, t } = await getI18n();
  const from = SURAHS[j.start.s - 1];
  const to = SURAHS[j.end.s - 1];
  const description = fmt(t.juz.metaDescription, {
    n: j.n,
    language: t.languageName,
    from: `${nameIn(from, lang)} ${j.start.s}:${j.start.a}`,
    to: `${nameIn(to, lang)} ${j.end.s}:${j.end.a}`,
  });
  return pageMeta({ lang, path: `/juz/${j.n}`, title: fmt(t.juz.metaTitle, { n: j.n, language: t.languageName }), description: `${description} ${t.juz.indexIntro}` });
}

async function JuzPageContent({ params }: { params: PageProps<'/[lang]/juz/[n]'>['params'] }) {
  const j = await juzOf(params);
  if (!j) notFound();
  const { lang, t, href } = await getI18n();
  const parts = await juzVerses(j.n, lang);

  return (
    <div className="px-5">
      <JsonLd
        data={breadcrumbs([
          { name: t.juz.crumb, path: href('/juz') },
          { name: fmt(t.juz.title, { n: j.n }), path: href(`/juz/${j.n}`) },
        ])}
      />
      <header className="mx-auto max-w-3xl pb-6 pt-14 text-center">
        <nav aria-label="Breadcrumb" className="text-[14px] text-ink-3">
          <Link href="/juz" className="hover:text-accent">
            {t.juz.all}
          </Link>
        </nav>
        <h1 className="mt-6 text-[clamp(32px,5vw,48px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{fmt(t.juz.title, { n: j.n })}</h1>
      </header>
      <ReaderSettings />

      <div className="mx-auto max-w-3xl side:md:max-w-6xl">
        {parts.map(({ surah, verses }) => (
          <section key={surah.n} aria-label={fmt(t.quran.surah, { name: nameIn(surah, lang) })} className="mt-10">
            <Link href={surahUrl(surah)} className="flex items-baseline justify-between border-b border-hairline pb-3 hover:text-accent">
              <span className="text-[22px] text-ink">
                {surah.n}. {nameIn(surah, lang)}
              </span>
              <span lang="ar" className="quran text-[26px] text-accent">
                {surah.arabic}
              </span>
            </Link>
            {verses[0].a === 1 && openingOf(surah.n, verses[0]).bismillah && (
              <p lang="ar" dir="rtl" className="quran mt-8 text-center text-[clamp(24px,3.4vw,30px)] text-ink">
                {BISMILLAH}
              </p>
            )}
            <VerseList surah={surah} verses={verses} />
          </section>
        ))}
        <nav aria-label={t.juz.others} className="mt-14 flex justify-between text-[16px]">
          {j.n > 1 ? (
            <Link href={`/juz/${j.n - 1}`} className="rounded-full border border-hairline px-5 py-2.5 text-ink-2 hover:border-accent hover:text-accent">
              {fmt(t.juz.title, { n: j.n - 1 })}
            </Link>
          ) : (
            <span />
          )}
          {j.n < 30 && (
            <Link href={`/juz/${j.n + 1}`} className="rounded-full border border-hairline px-5 py-2.5 text-ink-2 hover:border-accent hover:text-accent">
              {fmt(t.juz.title, { n: j.n + 1 })}
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}

/**
 * Every juz is prerendered whole; an unknown number is
 * Checked before the Suspense boundary: notFound() inside it comes after the response has started,
 * so an unknown address went out as 200 + noindex (a soft 404) instead of a real 404.
 */
export default async function JuzPage({ params }: PageProps<'/[lang]/juz/[n]'>) {
  if (!(await juzOf(params))) notFound();
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <JuzPageContent params={params} />
    </Suspense>
  );
}
