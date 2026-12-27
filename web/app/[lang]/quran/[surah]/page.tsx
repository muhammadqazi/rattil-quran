import type { Metadata } from 'next';
import Link from '@/components/link';
import { Suspense } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';

import { AppCta } from '@/components/quran/app-cta';
import { SurahPlayer } from '@/components/quran/surah-player';
import { ArrowIcon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { ReaderSettings } from '@/components/quran/reader-settings';
import { SurahInfo } from '@/components/quran/surah-info';
import { VerseList } from '@/components/quran/verse';
import { fmt } from '@/lib/i18n/fmt';
import { rich } from '@/lib/i18n/rich';
import { getI18n, pageMeta } from '@/lib/i18n/server';
import { BISMILLAH, RECITERS, SURAHS, excerpt, findSurah, localVerses, openingOf, surahUrl, translatorOf , nameIn } from '@/lib/quran';
import { JsonLd, breadcrumbs } from '@/lib/seo';
import { absolute } from '@/lib/site';

export function generateStaticParams() {
  return SURAHS.map((s) => ({ surah: s.slug }));
}

export async function generateMetadata({ params }: PageProps<'/[lang]/quran/[surah]'>): Promise<Metadata> {
  const s = findSurah((await params).surah);
  if (!s) return {};
  const { lang, t, num } = await getI18n();
  const place = t.place[s.place as keyof typeof t.place];
  const first = excerpt((await localVerses(lang, s.n))[0].en, 90);
  const title = fmt(lang === 'en' ? t.quran.surahMetaTitle : t.quran.surahMetaTitleNoMeaning, { name: nameIn(s, lang), meaning: s.meaning, language: t.languageName });
  const description = fmt(t.quran.surahMetaDescription, { name: nameIn(s, lang), arabic: s.arabic, n: num(s.n), verses: num(s.verses), place, language: t.languageName, first });
  return pageMeta({ lang, path: surahUrl(s), title, description, ownImage: true });
}

async function SurahPageContent({ params }: { params: PageProps<'/[lang]/quran/[surah]'>['params'] }) {
  const key = (await params).surah;
  const surah = findSurah(key);
  if (!surah) notFound();
  const { lang, t, href, num } = await getI18n();
  if (key !== surah.slug) permanentRedirect(href(surahUrl(surah)));

  const [verses, translator] = await Promise.all([localVerses(lang, surah.n), translatorOf(lang)]);
  const place = t.place[surah.place as keyof typeof t.place];
  const showBismillah = openingOf(surah.n, verses[0]).bismillah;
  const prev = SURAHS[surah.n - 2];
  const next = SURAHS[surah.n];
  // Surahs around this one for the side list: three before and three after where there are.
  const from = Math.max(0, Math.min(surah.n - 4, SURAHS.length - 7));
  const around = SURAHS.slice(from, from + 7);

  return (
    <div>
      <JsonLd
        data={[
          breadcrumbs([
            { name: t.quran.crumb, path: href('/quran') },
            { name: fmt(t.quran.surah, { name: nameIn(surah, lang) }), path: href(surahUrl(surah)) },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Chapter',
            name: `Surah ${surah.name} (${surah.arabic})`,
            alternateName: surah.meaning,
            position: surah.n,
            url: absolute(href(surahUrl(surah))),
            inLanguage: ['ar', lang],
            isPartOf: { '@type': 'Book', name: 'The Quran', alternateName: 'القرآن الكريم' },
          },
        ]}
      />

      <Container className="pt-8">
        <nav aria-label="Breadcrumb" className="text-[14px] text-ink-2">
          <Link href="/quran" className="hover:text-ink">
            {t.quran.crumb}
          </Link>
          <span className="mx-2 text-ink-3" aria-hidden>
            /
          </span>
          <span className="text-ink">{fmt(t.quran.surahCrumb, { n: surah.n })}</span>
        </nav>
      </Container>

      <Container className="grid gap-16 pt-8 lg:grid-cols-[minmax(0,1fr)_340px] side:lg:grid-cols-1">
        <div className="min-w-0">
          <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-divider pb-8">
            <div>
              <h1 className="text-[clamp(36px,4.6vw,56px)] font-semibold leading-[1.05] tracking-[-0.04em] text-ink">{fmt(t.quran.surah, { name: nameIn(surah, lang) })}</h1>
              <p className="mt-3 text-[16px] text-ink-2">
                {lang === 'en' && `${surah.meaning}. `}
                {fmt(t.quran.surahLine, { verses: num(surah.verses), place, juz: num(surah.juz), page: num(surah.page) })}
              </p>
            </div>
            <p lang="ar" dir="rtl" className="quran text-[clamp(44px,5vw,56px)] leading-[1.3] text-ink">
              {surah.arabic}
            </p>
          </header>

          <SurahInfo surah={surah} verses={verses} lang={lang} />

          <ReaderSettings />

          <div className="mt-8">
            <SurahPlayer surah={surah.n} name={fmt(t.quran.surah, { name: nameIn(surah, lang) })} reciters={RECITERS} />

            {showBismillah && (
              <p lang="ar" dir="rtl" className="quran mt-12 text-center text-[clamp(26px,3vw,32px)] leading-[2] text-ink">
                {BISMILLAH}
              </p>
            )}

            <div className="mt-4">
              <VerseList surah={surah} verses={verses} />
            </div>

            <nav aria-label={t.quran.others} className="mt-14 grid gap-3 sm:grid-cols-2">
              {prev ? (
                <Link href={surahUrl(prev)} className="rounded-[20px] border border-hairline p-5 transition-colors hover:border-ink-3">
                  <span className="block text-[13px] text-ink-2">{t.quran.previous}</span>
                  <span className="mt-1 block text-[18px] font-semibold text-ink">
                    {prev.n}. {nameIn(prev, lang)}
                  </span>
                </Link>
              ) : (
                <span />
              )}
              {next && (
                <Link href={surahUrl(next)} className="rounded-[20px] border border-hairline p-5 text-end transition-colors hover:border-ink-3">
                  <span className="block text-[13px] text-ink-2">{t.quran.next}</span>
                  <span className="mt-1 block text-[18px] font-semibold text-ink">
                    {next.n}. {nameIn(next, lang)}
                  </span>
                </Link>
              )}
            </nav>

            <p className="mt-10 text-center text-[13px] leading-relaxed text-ink-3">
              {rich(t.quran.credits, {
                tanzil: (
                  <a href="https://tanzil.net" className="underline underline-offset-4 hover:text-ink">
                    {t.quran.tanzil}
                  </a>
                ),
                translation: fmt(t.quran.translationCredit, { translator }),
                mp3quran: (
                  <a href="https://mp3quran.net" className="underline underline-offset-4 hover:text-ink">
                    mp3quran.net
                  </a>
                ),
              })}
            </p>
            <p className="mt-3 text-center text-[13px] text-ink-3">
              <Link rel="nofollow" href={`/report?topic=quran&page=${encodeURIComponent(href(surahUrl(surah)))}`} className="underline decoration-hairline underline-offset-4 hover:text-ink">
                {t.quran.report}
              </Link>
            </p>
          </div>
        </div>

        <aside className="flex flex-col gap-5 side:lg:hidden lg:sticky lg:top-28 lg:self-start">
          <nav aria-labelledby="others-title" className="rounded-[24px] border border-hairline bg-card p-6">
            <h2 id="others-title" className="text-[13px] font-medium text-ink-2">
              {t.quran.others}
            </h2>
            <ul className="mt-3">
              {around.map((o) => (
                <li key={o.slug}>
                  <Link
                    href={surahUrl(o)}
                    aria-current={o.n === surah.n ? 'page' : undefined}
                    className={`flex items-center gap-3 border-b border-divider py-3 last:border-b-0 ${o.n === surah.n ? 'text-ink' : 'text-ink-2 hover:text-ink'}`}>
                    <span className={`grid size-8 shrink-0 place-items-center rounded-full border text-[12px] tabular-nums ${o.n === surah.n ? 'border-accent bg-accent text-on-accent' : 'border-hairline'}`}>{num(o.n)}</span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{nameIn(o, lang)}</span>
                    <span lang="ar" className="quran text-[20px] leading-none">
                      {o.arabic}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/quran" className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink hover:text-ink-2">
              {t.home.allSurahs}
              <ArrowIcon />
            </Link>
          </nav>
          <AppCta />
        </aside>
      </Container>
    </div>
  );
}

/**
 * Every known URL is prerendered whole. An unknown surah is checked here, before the Suspense
 * boundary: notFound() inside it comes after the response has started, so the page went out as
 * 200 + noindex (a soft 404) instead of a real 404. The same goes for redirects.
 */
export default async function SurahPage({ params }: PageProps<'/[lang]/quran/[surah]'>) {
  const key = (await params).surah;
  const surah = findSurah(key);
  if (!surah) notFound();
  // /quran/Al-Kahf → /quran/al-kahf as a real 308 (inside Suspense it became a meta refresh).
  if (key !== surah.slug) permanentRedirect((await getI18n()).href(surahUrl(surah)));
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <SurahPageContent params={params} />
    </Suspense>
  );
}
