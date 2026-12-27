import Link from '@/components/link';
import type { ReactNode } from 'react';

import { Grades, WithSalawat } from '@/components/hadith/hadith-card';
import { RubElHizb } from '@/components/rub-el-hizb';
import type { Cite, GuideLang, GuideVerse } from '@/lib/guides';
import { BISMILLAH, arabicDigits, nameIn, surahUrl, verseUrl, type Surah } from '@/lib/quran';
import { JsonLd, breadcrumbs } from '@/lib/seo';
import { absolute } from '@/lib/site';
import { localize } from '@/lib/i18n/config';

/** The guides' own interface words, in their two languages. */
export const GUIDE_UI = {
  en: {
    quran: 'Quran',
    surah: (s: Surah) => `Surah ${s.name}`,
    openVerse: 'Open the verse',
    readInSurah: 'Read it in the surah',
    meaningBy: (translator: string) => `Meaning: ${translator}`,
    readHadith: 'Read the hadith',
    alsoIn: 'Also narrated in',
    sourcesTitle: 'Sources',
    sources: 'The Arabic text of the Quran is from the Tanzil Project, unchanged. The English meaning is Marmaduke Pickthall’s (1930). Each hadith is quoted in Arabic from the collections on this site and links to its page; the line beneath it says in our own words what it is about, and is not a translation.',
    report: 'Report a problem',
  },
  ar: {
    quran: 'القرآن الكريم',
    surah: (s: Surah) => `سورة ${s.arabic}`,
    openVerse: 'صفحة الآية',
    readInSurah: 'اقرأها في السورة',
    meaningBy: (translator: string) => `التفسير: ${translator}`,
    readHadith: 'صفحة الحديث',
    alsoIn: 'ورواه أيضًا',
    sourcesTitle: 'المصادر',
    sources: 'نص القرآن الكريم من مشروع تنزيل دون أي تغيير، والتفسير من التفسير الميسر (مجمع الملك فهد) عن مشروع تنزيل. وكل حديث منقول بنصه من كتب الحديث في هذا الموقع مع رابط صفحته، وما تحته وصف موجز بكلماتنا لموضوعه.',
    report: 'الإبلاغ عن مشكلة',
  },
} as const;

/** A guide page: breadcrumb, title, intro, its sections, then the sources and the report link. */
export function GuideArticle({
  lang,
  path,
  title,
  intro,
  crumbs = [],
  children,
}: {
  lang: GuideLang;
  path: string;
  title: string;
  intro: ReactNode;
  crumbs?: { name: string; path: string }[];
  children: ReactNode;
}) {
  const ui = GUIDE_UI[lang];
  const trail = [...crumbs, { name: title, path }];
  return (
    <article className="px-5 pb-16">
      <JsonLd
        data={[
          breadcrumbs(trail.map((c) => ({ name: c.name, path: localize(lang, c.path) }))),
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: title,
            url: absolute(localize(lang, path)),
            inLanguage: lang,
            isPartOf: { '@type': 'WebSite', name: 'Rattil Quran', url: absolute('/') },
          },
        ]}
      />
      <div className="mx-auto max-w-3xl pt-12 sm:pt-16">
        <nav aria-label="Breadcrumb" className="text-center text-[14px] text-ink-3">
          {crumbs.map((c) => (
            <span key={c.path}>
              <Link href={c.path} className="hover:text-accent">
                {c.name}
              </Link>
              <span className="mx-2">/</span>
            </span>
          ))}
          <span>{title}</span>
        </nav>
        <h1 className="mt-6 text-balance text-center text-[clamp(32px,5vw,48px)] font-semibold leading-tight tracking-[-0.02em] text-ink">{title}</h1>
        <div className="mx-auto mt-4 max-w-2xl text-pretty text-center text-[18px] leading-relaxed text-ink-2">{intro}</div>

        {children}

        <section aria-labelledby="sources" className="mt-16 border-t border-divider pt-8">
          <h2 id="sources" className="text-[15px] font-semibold text-ink">
            {ui.sourcesTitle}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-3">{ui.sources}</p>
          <p className="mt-4 text-[13px] text-ink-3">
            <Link rel="nofollow" href={`/report?topic=quran&page=${encodeURIComponent(localize(lang, path))}`} className="underline decoration-hairline underline-offset-4 hover:text-accent">
              {ui.report}
            </Link>
          </p>
        </section>
      </div>
    </article>
  );
}

/** A titled section of a guide. */
export function GuideSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-14">
      <h2 id={id} className="text-[clamp(22px,3vw,28px)] font-semibold leading-snug tracking-[-0.02em] text-ink">
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-[17px] leading-[1.75] text-ink-2 [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline">{children}</div>
    </section>
  );
}

/**
 * Verses as the mushaf has them (Tanzil's Arabic, unchanged; the Bismillah of a first verse on its
 * own line), each followed by its meaning in the page's language, with a caption and links.
 */
export function VersePanel({ lang, surah, verses, translator }: { lang: GuideLang; surah: Surah; verses: GuideVerse[]; translator: string }) {
  const ui = GUIDE_UI[lang];
  const first = verses[0];
  const last = verses[verses.length - 1];
  const ref = first.a === last.a ? `${surah.n}:${first.a}` : `${surah.n}:${first.a}–${last.a}`;
  return (
    <figure className="relative mt-10 overflow-hidden rounded-[20px] border border-hairline bg-surface px-6 py-10 sm:px-12">
      <RubElHizb className="pointer-events-none absolute -end-16 -top-16 size-56 text-accent opacity-[0.08]" />
      {first.bismillah && (
        <p lang="ar" dir="rtl" className="quran mb-6 text-center text-[24px] text-ink-2">
          {BISMILLAH}
        </p>
      )}
      <div className="space-y-8">
        {verses.map((v) => (
          <div key={v.a}>
            <blockquote lang="ar" dir="rtl" className="quran text-center text-[clamp(26px,4.4vw,38px)] leading-[2] text-ink">
              {v.ar}
              <span className="me-2 text-accent">{`۝${arabicDigits(v.a)}`}</span>
            </blockquote>
            <p dir={lang === 'ar' ? 'rtl' : undefined} className="mx-auto mt-4 max-w-2xl text-pretty text-center text-[clamp(17px,2.2vw,19px)] leading-[1.75] text-translation">
              {verses.length > 1 && <span className="me-1 text-[13px] tabular-nums text-ink-3">({v.a})</span>}
              {v.meaning}
            </p>
          </div>
        ))}
      </div>
      <figcaption className="mt-8 text-center text-[14px] text-ink-3">
        {nameIn(surah, lang)} {ref}. {ui.meaningBy(translator)}
        <span className="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2">
          <Link href={verseUrl(surah, first.a)} className="underline decoration-hairline underline-offset-4 hover:text-accent">
            {ui.openVerse}
          </Link>
          <Link href={`${surahUrl(surah)}#v${first.a}`} className="underline decoration-hairline underline-offset-4 hover:text-accent">
            {ui.readInSurah}
          </Link>
        </span>
      </figcaption>
    </figure>
  );
}

/** A hadith from the site's data: its reference (linking to its page), the Arabic, our description. */
export async function HadithCite({ cite, lang }: { cite: Cite; lang: GuideLang }) {
  const ui = GUIDE_UI[lang];
  return (
    <article className="rounded-[20px] border border-hairline p-6 sm:p-7">
      <Link
        href={cite.href}
        className="inline-flex items-center rounded-full border border-hairline px-3 py-1 text-[13px] tabular-nums text-ink-2 no-underline transition-colors hover:border-accent hover:text-accent">
        {cite.label}
      </Link>
      <p lang="ar" dir="rtl" className="mt-5 font-naskh text-[calc(21px*var(--ar))] leading-[2.05] text-ink">
        {cite.ar}
      </p>
      {cite.about && (
        <p className="mt-4 border-s-2 border-hairline ps-4 text-[16px] leading-[1.7] text-ink-2">
          <WithSalawat text={cite.about} />
        </p>
      )}
      {cite.grades.length > 0 && (
        <div className="mt-4">
          <Grades grades={cite.grades} />
        </div>
      )}
      <p className="mt-4 text-[14px]">
        <Link href={cite.href} className="text-accent underline-offset-4 hover:underline">
          {ui.readHadith}
        </Link>
      </p>
    </article>
  );
}

/** Other places the same narration is found, by reference, each linking to its page. */
export function AlsoIn({ cites, lang }: { cites: Cite[]; lang: GuideLang }) {
  if (!cites.length) return null;
  return (
    <p className="text-[15px] text-ink-3">
      {GUIDE_UI[lang].alsoIn}:{' '}
      {cites.map((c, i) => (
        <span key={c.id}>
          {i > 0 && (lang === 'ar' ? '، ' : ', ')}
          <Link href={c.href} className="tabular-nums text-accent underline-offset-4 hover:underline">
            {c.label}
          </Link>
        </span>
      ))}
    </p>
  );
}
