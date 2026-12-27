'use client';

import Link from '@/components/link';

import { authClient } from '@/lib/auth-client';

/** "Sign in", or the reader's initial linking to their dashboard. Read in the browser so pages stay static. */
export function AccountLink() {
  const { data, isPending } = authClient.useSession();
  if (isPending) return <span className="size-10" aria-hidden />;
  if (!data)
    return (
      <Link href="/sign-in" className="hidden rounded-full px-3.5 py-2 text-[15px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink sm:inline-block">
        Sign in
      </Link>
    );
  return (
    <Link
      href="/dashboard"
      aria-label="Your dashboard"
      className="grid size-10 place-items-center rounded-full bg-wash text-[15px] text-accent transition-colors hover:bg-accent hover:text-on-accent">
      {data.user.name.trim().charAt(0).toUpperCase() || '•'}
    </Link>
  );
}
