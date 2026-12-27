import type { Metadata } from 'next';

import Link from '@/components/link';
import { SurahList } from '@/components/quran/surah-list';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n, pageMeta } from '@/lib/i18n/server';
import { SURAHS } from '@/lib/quran';
import { JsonLd, breadcrumbs } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return pageMeta({
    lang,
    path: '/quran',
    title: fmt(t.quran.indexMetaTitle, { language: t.languageName }),
    description: fmt(t.quran.indexMetaDescription, { language: t.languageName }),
  });
}

export default async function QuranIndex() {
  const { lang, t, href } = await getI18n();
  const list = SURAHS.map(({ n, slug, name, meaning, arabic, verses, place }) => ({
    n,
    slug,
    name,
    // Surah meanings are in English only; other languages show the name and where it was revealed.
    meaning: lang === 'en' ? meaning : '',
    arabic,
    verses,
    place: t.place[place as keyof typeof t.place],
  }));
  return (
    <div className="px-5">
      <JsonLd data={breadcrumbs([{ name: t.quran.crumb, path: href('/quran') }])} />
      <header className="mx-auto max-w-2xl pb-10 pt-14 text-center">
        <p lang="ar" className="quran text-[clamp(44px,8vw,72px)] leading-[1.8] text-accent">
          القرآن الكريم
        </p>
        <h1 className="mt-2 text-[clamp(32px,5vw,48px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{t.quran.indexTitle}</h1>
        <p className="mt-4 text-[18px] leading-relaxed text-ink-2">
          {fmt(t.quran.indexIntro, { language: t.languageName })}{' '}
          <Link href="/juz" className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
            {t.quran.byJuz}
          </Link>
          .
        </p>
      </header>
      <div className="mx-auto max-w-6xl">
        <SurahList surahs={list} />
      </div>
    </div>
  );
}
