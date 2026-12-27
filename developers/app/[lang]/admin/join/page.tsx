import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { acceptInvite } from '@/app/[lang]/admin/actions';
import { ActionForm } from '@/components/admin/forms';
import { SitePage } from '@/components/shell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/chip';
import { Panel } from '@/components/ui/panel';
import { getLang } from '@/lib/lang';
import { currentUser } from '@/lib/session';

export const metadata: Metadata = { title: 'Join the team', robots: { index: false, follow: false } };

/** Where an invitation link leads. Signs the person in first, then they accept with one button. */
export default async function Join({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if ((await getLang()) !== 'en') notFound();
  const token = (await searchParams).token;
  const valid = typeof token === 'string' && /^[0-9a-f]{64}$/.test(token);
  const user = await currentUser();
  if (!user && valid) redirect(`/sign-in?next=${encodeURIComponent(`/admin/join?token=${token}`)}`);
  return (
    <SitePage>
      <main id="main" className="mx-auto w-full max-w-[560px] flex-1 px-5 pb-20 pt-[clamp(48px,8vw,96px)]">
        <Badge>Rattil Quran team</Badge>
        <h1 className="mt-5 text-[clamp(34px,5vw,44px)] leading-[1.12] font-semibold tracking-[-1.4px]">Join the Rattil Quran team</h1>
        <Panel as="div" className="mt-8">
          {!valid ? (
            <Alert tone="warn" live={false}>
              This invitation link isn’t complete. Open the whole link you were sent, or ask for a new one.
            </Alert>
          ) : (
            <>
              <p className="mb-4 text-[15px] leading-[23px]">
                You are signed in as <strong className="font-semibold">{user!.email}</strong>. The invitation works only if it was sent to this address.
              </p>
              <ActionForm action={acceptInvite} hidden={{ token }} submit="Accept the invitation" busy="Joining…" />
              <p className="mt-5 text-[14px] text-ink-2">
                Then open{' '}
                <Link href="/admin" className="text-ink underline underline-offset-3">
                  the admin panel
                </Link>
                .
              </p>
            </>
          )}
        </Panel>
      </main>
    </SitePage>
  );
}
