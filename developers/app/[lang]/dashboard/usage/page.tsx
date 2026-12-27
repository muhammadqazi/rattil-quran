import type { Metadata } from 'next';

import { UsagePanel } from '@/components/dashboard/usage-panel';
import { PageHead } from '@/components/ui/panel';
import { keysWithRecentUse, listKeys, usage } from '@/lib/api-keys';
import { getLang } from '@/lib/lang';
import { requireUser } from '@/lib/session';
import { UI } from '@/lib/ui';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: UI[lang].dash.usage, robots: { index: false, follow: false } };
}

/** The last 30 days for each key. */
export default async function UsagePage() {
  const lang = await getLang();
  const t = UI[lang].dash;
  const user = await requireUser(lang);
  const shown = keysWithRecentUse(await listKeys(user.id));
  const counts = await usage(user.id, shown.map((k) => k.id), 30);
  return (
    <>
      <PageHead title={t.usage} lead={t.usageLine} />
      <UsagePanel keys={shown} usage={counts} />
    </>
  );
}
