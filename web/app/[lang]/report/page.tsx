import type { Metadata } from 'next';

import { FormPage } from '@/components/forms/form-page';
import { ReportForm, type ReportContext } from '@/components/forms/report-form';
import Link from '@/components/link';
import { bindings } from '@/lib/cf';
import { isMosqueId, isPagePath, isTopic, type Topic } from '@/lib/forms/rules';
import { mosqueName } from '@/lib/forms/server';
import { pageMeta } from '@/lib/i18n/server';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/report',
  title: 'Report a Problem',
  description: 'Tell us about a mistake in the Quran text or translation, a mosque, prayer times, the Rattil Quran app or this website.',
});

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

/** Links can fill in what the report is about: ?mosque=<id>, ?page=<path>, ?topic=quran. */
export default async function Report({ searchParams }: PageProps<'/[lang]/report'>) {
  const q = await searchParams;
  const mosqueId = one(q.mosque);
  const page = one(q.page);
  const t = one(q.topic);

  const context: ReportContext = {};
  if (mosqueId && isMosqueId(mosqueId)) {
    const db = (await bindings())?.MOSQUES_DB;
    context.mosque = { id: mosqueId, name: db ? await mosqueName(db, mosqueId) : null };
  } else if (page && isPagePath(page)) context.page = page;

  const topic: Topic | '' = isTopic(t) ? t : context.mosque ? 'mosque_wrong' : '';

  return (
    <FormPage
      title="Report a problem"
      path="/report"
      table="reports"
      intro={
        <p>
          Found a mistake? Tell us what you saw and where. Reports about the Quran’s text or its translation are read first. For anything else,
          you can also <Link href="/contact">contact us</Link>.
        </p>
      }>
      <ReportForm topic={topic} context={context} />
    </FormPage>
  );
}
