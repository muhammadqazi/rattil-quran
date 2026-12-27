import type { Metadata } from 'next';

import { AccountPanel } from '@/components/dashboard/account-panel';
import { PageHead } from '@/components/ui/panel';
import { getLang } from '@/lib/lang';
import { requireUser } from '@/lib/session';
import { UI } from '@/lib/ui';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: UI[lang].dash.account, robots: { index: false, follow: false } };
}

/** Who is signed in; signing out; deleting the account. */
export default async function AccountPage() {
  const lang = await getLang();
  const t = UI[lang].dash;
  const user = await requireUser(lang);
  return (
    <>
      <PageHead title={t.account} lead={t.accountLine} />
      <AccountPanel name={user.name} email={user.email} image={user.image} />
    </>
  );
}
