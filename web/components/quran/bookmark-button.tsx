'use client';

import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useState, useTransition } from 'react';

import { toggleBookmark } from '@/app/actions';
import { authClient } from '@/lib/auth-client';

/** Keep a verse for later. Signed-in readers keep it on their account, on every device. */
export function BookmarkButton({ surah, ayah }: { surah: number; ayah: number }) {
  const { data } = authClient.useSession();
  const path = usePathname();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [pending, start] = useTransition();
  if (!data)
    return (
      <Link href={`/sign-in?next=${encodeURIComponent(path)}`} className="text-[14px] text-ink-3 underline-offset-4 hover:text-accent hover:underline">
        Sign in to bookmark
      </Link>
    );
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(async () => setSaved(await toggleBookmark(surah, ayah)))}
      className="rounded-full border border-hairline px-4 py-2 text-[14px] text-ink-2 hover:border-accent hover:text-accent disabled:opacity-60">
      {saved ? 'Bookmarked' : saved === false ? 'Removed, bookmark again' : 'Bookmark this verse'}
    </button>
  );
}
