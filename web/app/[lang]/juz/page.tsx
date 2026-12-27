import type { Metadata } from 'next';
import Link from '@/components/link';

import { JUZ, SURAHS , nameIn } from '@/lib/quran';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n, pageMeta } from '@/lib/i18n/server';
import { JsonLd, breadcrumbs } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return pageMeta({ lang, path: '/juz', title: t.juz.indexMetaTitle, description: fmt(t.juz.indexMetaDescription, { language: t.languageName }) });
}

export default async function JuzIndex() {
  const { lang, t, href } = await getI18n();
  return (
    <div className="px-5">
      <JsonLd data={breadcrumbs([{ name: t.juz.crumb, path: href('/juz') }])} />
      <header className="mx-auto max-w-2xl pb-10 pt-14 text-center">
        <h1 className="text-[clamp(32px,5vw,48px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{t.juz.indexTitle}</h1>
        <p className="mt-4 text-[18px] leading-relaxed text-ink-2">
          {t.juz.indexIntro}
        </p>
      </header>
      <ol className="mx-auto grid max-w-6xl gap-px overflow-hidden rounded-[20px] border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-3">
        {JUZ.map((j) => {
          const from = SURAHS[j.start.s - 1];
          const to = SURAHS[j.end.s - 1];
          return (
            <li key={j.n} className="bg-page">
              <Link href={`/juz/${j.n}`} className="group flex items-center gap-4 p-5 transition-colors hover:bg-surface-2">
                <span className="grid size-10 shrink-0 place-items-center rounded-full border border-hairline text-[14px] tabular-nums text-ink-2 group-hover:border-accent group-hover:text-accent">
                  {j.n}
                </span>
                <span className="min-w-0">
                  <span className="block text-[17px] text-ink">{fmt(t.juz.title, { n: j.n })}</span>
                  <span className="block truncate text-[14px] text-ink-2">
                    {fmt(t.juz.range, { from: nameIn(from, lang), fromRef: `${j.start.s}:${j.start.a}`, to: nameIn(to, lang), toRef: `${j.end.s}:${j.end.a}` })}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
