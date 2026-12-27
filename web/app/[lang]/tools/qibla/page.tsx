import type { Metadata } from 'next';

import { getI18n, pageMeta } from '@/lib/i18n/server';
import { rich } from '@/lib/i18n/rich';
import Link from '@/components/link';

import { QiblaCompass } from '@/components/tools/qibla-compass';
import { ToolPage } from '@/components/tools/tool-page';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return pageMeta({ lang, path: '/tools/qibla', title: t.tools.qibla.metaTitle, description: t.tools.qibla.description });
}

export default async function QiblaPage() {
  const { t } = await getI18n();
  const q = t.tools.qibla;
  return (
    <ToolPage slug="qibla" title={q.title} intro={q.intro}>
      <QiblaCompass t={q} />
      <p className="mx-auto mt-14 max-w-xl text-center text-[15px] leading-relaxed text-ink-2">
        {rich(q.note, {
          link: (
            <Link href="/prayer-times" className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
              {q.noteLink}
            </Link>
          ),
        })}
      </p>
    </ToolPage>
  );
}
