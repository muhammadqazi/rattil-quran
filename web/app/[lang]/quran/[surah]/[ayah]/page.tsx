import type { Metadata } from 'next';
import Link from '@/components/link';
import { Suspense } from 'react';
import { notFound, permanentRedirect } from 'next/navigation';

import { AppCta } from '@/components/quran/app-cta';
import { RubElHizb } from '@/components/rub-el-hizb';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n, getLang, pageMeta } from '@/lib/i18n/server';
import { BISMILLAH, SURAHS, arabicDigits, excerpt, findSurah, localVerses, openingOf, surahUrl, translatorOf, verseUrl , nameIn } from '@/lib/quran';
import { JsonLd, breadcrumbs } from '@/lib/seo';
import { absolute } from '@/lib/site';
import { VerseGuideLink } from '@/components/guides/verse-guide-link';

/** Every verse in English at build time; in other languages each renders on its first visit and is kept. */
export async function generateStaticParams() {
  if ((await getLang()) !== 'en') return [{ surah: 'al-fatihah', ayah: '1' }];
  return SURAHS.flatMap((s) => Array.from({ length: s.verses }, (_, i) => ({ surah: s.slug, ayah: String(i + 1) })));
}

async function resolve(params: PageProps<'/[lang]/quran/[surah]/[ayah]'>['params']) {
  const { lang, surah: key, ayah } = await params;
  const surah = findSurah(key);
  const n = Number(ayah);
  if (!surah || !Number.isInteger(n) || n < 1 || n > surah.verses) return null;
  const all = await localVerses(lang, surah.n);
  return { surah, all, verse: all[n - 1], key, ayah };
}

export async function generateMetadata({ params }: PageProps<'/[lang]/quran/[surah]/[ayah]'>): Promise<Metadata> {
  const r = await resolve(params);
  if (!r) return {};
  const { lang, t, num } = await getI18n();
  const { surah, verse } = r;
  const ref = `${surah.n}:${verse.a}`;
  const quote = `${nameIn(surah, lang)} ${ref}: “${excerpt(verse.en, 150)}”`;
  // A short verse makes a thin description; the surah's line fills it out.
  const place = t.place[surah.place as keyof typeof t.place];
  const line = fmt(t.quran.surahLine, { verses: num(surah.verses), place, juz: num(verse.juz), page: num(verse.page) });
  // The work's short name, without its publisher ("التفسير الميسر، مجمع الملك فهد" → "التفسير الميسر"),
  // for the Arabic title ("تفسير سورة … – التفسير الميسر"); other languages' titles don't use it.
  const translator = (await translatorOf(lang)).split('،')[0].trim();
  return pageMeta({
    lang,
    path: verseUrl(surah, verse.a),
    title: fmt(t.quran.verseMetaTitle, { name: nameIn(surah, lang), a: verse.a, ref, translator }),
    description: quote.length < 110 ? `${quote} ${line}` : quote,
    ownImage: true,
  });
}

async function VersePageContent({ params }: { params: PageProps<'/[lang]/quran/[surah]/[ayah]'>['params'] }) {
  const r = await resolve(params);
  if (!r) notFound();
  const { lang, t, href, num } = await getI18n();
  const { surah, all, verse, key, ayah } = r;
  if (key !== surah.slug || ayah !== String(verse.a)) permanentRedirect(href(verseUrl(surah, verse.a)));

  const translator = await translatorOf(lang);
  // The bookmark button (and the auth client it brings) only when accounts are on; the flag is spelled
  // out, not read from lib/features, so the build drops the import when it's off.
  const BookmarkButton = process.env.NEXT_PUBLIC_ACCOUNTS === 'on' ? (await import('@/components/quran/bookmark-button')).BookmarkButton : null;
  const { bismillah, text } = openingOf(surah.n, verse);
  const ref = `${surah.n}:${verse.a}`;
  const prev = verse.a > 1 ? all[verse.a - 2] : null;
  const next = verse.a < all.length ? all[verse.a] : null;
  const nearby = all.slice(Math.max(0, verse.a - 3), Math.min(all.length, verse.a + 2)).filter((v) => v.a !== verse.a);

  return (
    <div className="px-5">
      <JsonLd
        data={[
          breadcrumbs([
            { name: t.quran.crumb, path: href('/quran') },
            { name: fmt(t.quran.surah, { name: nameIn(surah, lang) }), path: href(surahUrl(surah)) },
            { name: fmt(t.quran.verseN, { a: verse.a }), path: href(verseUrl(surah, verse.a)) },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Quotation',
            text: verse.ar,
            inLanguage: 'ar',
            url: absolute(href(verseUrl(surah, verse.a))),
            isPartOf: { '@type': 'Chapter', name: `Surah ${surah.name}`, url: absolute(href(surahUrl(surah))) },
            // Arabic shows al-Muyassar, a commentary (tafsir) on the verse, not a translation of it.
            ...(lang === 'ar'
              ? { subjectOf: { '@type': 'CreativeWork', name: translator, inLanguage: 'ar', text: verse.en } }
              : { workTranslation: { '@type': 'CreativeWork', inLanguage: lang, text: verse.en, translator: { '@type': 'Person', name: translator } } }),
          },
        ]}
      />

      <div className="mx-auto max-w-3xl pt-12 sm:pt-16">
        <nav aria-label="Breadcrumb" className="text-center text-[14px] text-ink-3">
          <Link href="/quran" className="hover:text-accent">
            {t.quran.crumb}
          </Link>
          <span className="mx-2">/</span>
          <Link href={surahUrl(surah)} className="hover:text-accent">
            {fmt(t.quran.surah, { name: nameIn(surah, lang) })}
          </Link>
          <span className="mx-2">/</span>
          <span>{fmt(t.quran.verseN, { a: verse.a })}</span>
        </nav>

        <h1 className="mt-6 text-center text-[clamp(28px,4.4vw,40px)] leading-tight tracking-[-0.02em] text-ink font-semibold">
          {fmt(t.quran.verseTitle, { name: nameIn(surah, lang), a: verse.a })}
        </h1>
        <p className="mt-2 text-center text-[15px] text-ink-2">
          {lang === 'en' ? `${surah.meaning} ` : ''}
          {ref}. {fmt(t.quran.verseLine, { juz: num(verse.juz), page: num(verse.page) })}
        </p>

        <figure className="relative mt-12 overflow-hidden rounded-[20px] border border-hairline bg-surface px-6 py-12 sm:px-12">
          <RubElHizb className="pointer-events-none absolute -end-16 -top-16 size-56 text-accent opacity-[0.08]" />
          {bismillah && (
            <p lang="ar" dir="rtl" className="quran mb-6 text-center text-[24px] text-ink-2">
              {BISMILLAH}
            </p>
          )}
          <blockquote lang="ar" dir="rtl" className="quran text-center text-[clamp(30px,5vw,44px)] leading-[2] text-ink">
            {text}
            <span className="me-2 text-accent">{`۝${arabicDigits(verse.a)}`}</span>
          </blockquote>
          <figcaption className="mx-auto mt-8 max-w-2xl text-center">
            <p className="text-pretty text-[clamp(18px,2.4vw,21px)] leading-[1.7] text-translation">{verse.en}</p>
            <p className="mt-3 text-[14px] text-ink-3">
              {fmt(t.quran.verseCaption, { name: nameIn(surah, lang), ref, translator })}
            </p>
          </figcaption>
        </figure>
        {verse.sajdah && <p className="mt-4 text-center text-[15px] text-accent">{t.quran.prostration}</p>}
        <VerseGuideLink surah={surah.n} ayah={verse.a} lang={lang} className="mt-4" />
        {BookmarkButton && (
          <div className="mt-6 flex justify-center">
            <BookmarkButton surah={surah.n} ayah={verse.a} />
          </div>
        )}

        <nav aria-label={t.quran.neighbours} className="mt-8 flex items-center justify-between gap-4 text-[15px]">
          {prev ? (
            <Link href={verseUrl(surah, prev.a)} className="rounded-full border border-hairline px-4 py-2 text-ink-2 hover:border-accent hover:text-accent">
              {fmt(t.quran.verseN, { a: prev.a })}
            </Link>
          ) : (
            <span />
          )}
          <Link href={`${surahUrl(surah)}#v${verse.a}`} className="text-ink-2 underline decoration-hairline underline-offset-4 hover:text-accent">
            {t.quran.readInSurah}
          </Link>
          {next ? (
            <Link href={verseUrl(surah, next.a)} className="rounded-full border border-hairline px-4 py-2 text-ink-2 hover:border-accent hover:text-accent">
              {fmt(t.quran.verseN, { a: next.a })}
            </Link>
          ) : (
            <span />
          )}
        </nav>

        {nearby.length > 0 && (
          <section aria-labelledby="context" className="mt-16">
            <h2 id="context" className="text-[22px] text-ink">
              {t.quran.around}
            </h2>
            <ul className="mt-4 divide-y divide-hairline">
              {nearby.map((v) => (
                <li key={v.a}>
                  <Link href={verseUrl(surah, v.a)} className="block py-4 hover:text-accent">
                    <span className="text-[13px] tabular-nums text-ink-3">
                      {surah.n}:{v.a}
                    </span>
                    <span className="mt-1 block text-[17px] leading-relaxed text-translation">{excerpt(v.en, 220)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <AppCta wide className="mt-16" />

        <p className="mt-14 text-center text-[13px] text-ink-3">
          <Link rel="nofollow" href={`/report?topic=quran&page=${encodeURIComponent(href(verseUrl(surah, verse.a)))}`} className="underline decoration-hairline underline-offset-4 hover:text-accent">
            {t.quran.report}
          </Link>
        </p>
      </div>
    </div>
  );
}

/**
 * Every English verse is prerendered whole; an unknown surah or verse number is
 * Checked before the Suspense boundary: notFound() inside it comes after the response has started,
 * so an unknown address went out as 200 + noindex (a soft 404) instead of a real 404.
 */
export default async function VersePage({ params }: PageProps<'/[lang]/quran/[surah]/[ayah]'>) {
  const { surah: key, ayah } = await params;
  const surah = findSurah(key);
  const n = Number(ayah);
  if (!surah || !Number.isInteger(n) || n < 1 || n > surah.verses) notFound();
  // /quran/Al-Kahf/010 → /quran/al-kahf/10 as a real 308 (inside Suspense it became a meta refresh).
  if (key !== surah.slug || ayah !== String(n)) permanentRedirect((await getI18n()).href(verseUrl(surah, n)));
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <VersePageContent params={params} />
    </Suspense>
  );
}
