import type { Metadata } from 'next';
import Link from '@/components/link';

import { WithSalawat } from '@/components/hadith/hadith-card';
import { FORTIES, MAJOR, collectionUrl, compilerLine, type Collection } from '@/lib/hadith';
import type { Dict } from '@/lib/i18n/dictionaries/en';
import { fmt } from '@/lib/i18n/fmt';
import { rich } from '@/lib/i18n/rich';
import { getI18n, pageMeta } from '@/lib/i18n/server';
import { JsonLd, breadcrumbs } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return pageMeta({
    lang,
    path: '/hadith',
    title: fmt(t.hadith.metaTitle, { language: t.languageName }),
    description: fmt(t.hadith.metaDescription, { language: t.languageName }),
  });
}

function CollectionRow({ c, t, num }: { c: Collection; t: Dict; num: (n: number) => string }) {
  return (
    <li className="bg-page">
      <Link href={collectionUrl(c)} className="group flex h-full items-center justify-between gap-6 p-6 transition-colors hover:bg-surface-2">
        <span className="min-w-0">
          <span className="block text-[20px] text-ink transition-colors group-hover:text-ink-2">{c.name}</span>
          <span className="mt-1 block text-[14px] leading-snug text-ink-2">
            <WithSalawat text={compilerLine(c, t.hadith.died, t.hadith.qudsi)} />
          </span>
          <span className="mt-2 block text-[14px] tabular-nums text-ink-3">
            {c.books.length > 1 ? fmt(t.hadith.countBooks, { n: num(c.total), books: num(c.books.length) }) : fmt(t.hadith.count, { n: num(c.total) })}
          </span>
        </span>
        <span lang="ar" dir="rtl" className="shrink-0 font-naskh text-[26px] leading-none text-accent">
          {c.nameAr}
        </span>
      </Link>
    </li>
  );
}

export default async function HadithIndex() {
  const { t, href, num } = await getI18n();
  return (
    <div className="px-5">
      <JsonLd data={breadcrumbs([{ name: t.hadith.crumb, path: href('/hadith') }])} />
      <header className="mx-auto max-w-2xl pb-10 pt-14 text-center">
        <p lang="ar" className="font-naskh text-[clamp(44px,8vw,68px)] leading-[1.6] text-accent">
          الحديث النبوي
        </p>
        <h1 className="mt-1 text-[clamp(32px,5vw,48px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{t.hadith.title}</h1>
        <p className="mt-4 text-pretty text-[18px] leading-relaxed text-ink-2">
          <WithSalawat text={t.hadith.intro} />
        </p>
      </header>

      <section aria-labelledby="major" className="mx-auto max-w-5xl">
        <h2 id="major" className="text-[15px] text-ink-3">
          {t.hadith.major}
        </h2>
        <ul className="mt-4 grid gap-px overflow-hidden rounded-[20px] border border-hairline bg-hairline md:grid-cols-2">
          {MAJOR.map((c) => (
            <CollectionRow key={c.slug} c={c} t={t} num={num} />
          ))}
        </ul>
      </section>

      <section aria-labelledby="forties" className="mx-auto mt-14 max-w-5xl">
        <h2 id="forties" className="text-[15px] text-ink-3">
          {t.hadith.forties}
        </h2>
        <ul className="mt-4 grid gap-px overflow-hidden rounded-[20px] border border-hairline bg-hairline md:grid-cols-3">
          {FORTIES.map((c) => (
            <CollectionRow key={c.slug} c={c} t={t} num={num} />
          ))}
        </ul>
      </section>

      <p className="mx-auto mt-12 max-w-2xl text-center text-[13px] leading-relaxed text-ink-3">
        {rich(t.hadith.source, {
          api: (
            <a href="https://github.com/fawazahmed0/hadith-api" className="underline underline-offset-4 hover:text-accent">
              Hadith API
            </a>
          ),
        })}
      </p>
    </div>
  );
}
