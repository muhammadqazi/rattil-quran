import Link from '@/components/link';
import { Fragment } from 'react';

import { fmt } from '@/lib/i18n/fmt';
import { getI18n } from '@/lib/i18n/server';
import { arabicDigits, openingOf, type Surah, type Verse } from '@/lib/quran';

/**
 * One verse, laid out by the reading mode on <html data-read>:
 * verses (Arabic over English), reading (continuous Arabic like the mushaf), translation
 * (English only) or side (English and Arabic side by side on wide screens).
 */
export async function VerseBlock({ surah, verse, linked = true }: { surah: Surah; verse: Verse; linked?: boolean }) {
  const { t } = await getI18n();
  const ref = `${surah.n}:${verse.a}`;
  const { text } = openingOf(surah.n, verse);
  return (
    <article
      id={`v${verse.a}`}
      className="group scroll-mt-40 border-b border-divider py-8 last:border-b-0 reading:inline reading:border-0 reading:py-0 translation:py-5 side:md:grid side:md:grid-cols-2 side:md:items-start side:md:gap-x-12">
      <div className="mb-4 flex items-center justify-between gap-4 text-[13px] text-ink-3 reading:hidden translation:mb-2 side:md:col-span-2">
        {linked ? (
          <Link href={`/quran/${surah.slug}/${verse.a}`} className="rounded-full border border-hairline px-3 py-1 tabular-nums text-ink-2 transition-colors hover:border-ink-3 hover:text-ink">
            {ref}
          </Link>
        ) : (
          <span className="tabular-nums">{ref}</span>
        )}
        {verse.sajdah && <span className="text-accent">{t.quran.prostrationShort}</span>}
      </div>
      <p
        lang="ar"
        dir="rtl"
        className="quran text-[calc(clamp(26px,3.6vw,34px)*var(--ar))] text-ink reading:inline translation:hidden side:md:order-2 side:md:text-[calc(clamp(24px,2.6vw,30px)*var(--ar))]">
        {text}
        <span className="mx-2 text-accent">{`۝${arabicDigits(verse.a)}`}</span>
      </p>
      <p className="mt-4 max-w-3xl text-pretty text-[19px] font-medium leading-[30px] text-translation reading:hidden translation:mt-0 side:md:order-1 side:md:mt-2">
        {verse.en}
      </p>
    </article>
  );
}

/** Where a new mushaf page begins: shown only in reading mode, like turning the page. */
export async function PageMark({ page }: { page: number }) {
  const { t } = await getI18n();
  return (
    <span className="hidden reading:my-6 reading:flex reading:items-center reading:gap-4 reading:text-[13px] reading:text-ink-3" dir="ltr" aria-hidden>
      <span className="h-px flex-1 bg-hairline" />
      {fmt(t.ui.reader.page, { n: page })}
      <span className="h-px flex-1 bg-hairline" />
    </span>
  );
}

/** The verses of a surah (or part of one), with page marks between mushaf pages. */
export function VerseList({ surah, verses }: { surah: Surah; verses: Verse[] }) {
  return (
    <div className="reading:text-justify reading:leading-[2.5] reading:[direction:rtl] reading:[text-align-last:center]">
      {verses.map((v, i) => (
        <Fragment key={v.a}>
          {i > 0 && verses[i - 1].page !== v.page && <PageMark page={v.page} />}
          <VerseBlock surah={surah} verse={v} />
        </Fragment>
      ))}
    </div>
  );
}
