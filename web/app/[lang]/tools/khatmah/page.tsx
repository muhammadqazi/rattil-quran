import type { Metadata } from 'next';

import { getI18n, pageMeta } from '@/lib/i18n/server';
import type { Locale } from '@/lib/i18n/config';

import { KhatmahPlanner } from '@/components/tools/khatmah-planner';
import { ToolPage } from '@/components/tools/tool-page';
import { SURAHS, nameIn, versesOf } from '@/lib/quran';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return pageMeta({ lang, path: '/tools/khatmah', title: t.tools.khatmah.metaTitle, description: t.tools.khatmah.description });
}

/** Where each of the 604 mushaf pages begins, with the surah named as the language names it. */
async function pageStarts(lang: Locale) {
  const starts: { s: number; a: number; name: string; slug: string }[] = [];
  for (const surah of SURAHS) {
    for (const v of await versesOf(surah.n)) {
      if (!starts[v.page - 1]) starts[v.page - 1] = { s: surah.n, a: v.a, name: nameIn(surah, lang), slug: surah.slug };
    }
  }
  return starts;
}

export default async function KhatmahPage() {
  const { lang, t } = await getI18n();
  const k = t.tools.khatmah;
  return (
    <ToolPage slug="khatmah" title={k.title} intro={k.intro} wide>
      <div className="mx-auto max-w-2xl">
        <KhatmahPlanner pages={await pageStarts(lang)} t={k} />
      </div>
    </ToolPage>
  );
}
