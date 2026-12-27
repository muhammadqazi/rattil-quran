import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { SignOutButton } from '@/components/account/sign-out-button';
import { atLeast, requireUser } from '@/lib/dal';
import { ACCOUNTS } from '@/lib/features';

export const metadata: Metadata = { title: 'Your dashboard', robots: { index: false } };

async function Nav() {
  const me = await requireUser();
  const links = [
    { href: '/dashboard', label: 'Overview', show: true },
    { href: '/dashboard/bookmarks', label: 'Bookmarks', show: true },
    { href: '/dashboard/articles', label: 'My articles', show: atLeast(me, 'author') },
    { href: '/dashboard/review', label: 'Review', show: atLeast(me, 'moderator') },
    { href: '/dashboard/people', label: 'People', show: atLeast(me, 'admin') },
  ].filter((l) => l.show);
  return (
    <nav aria-label="Dashboard" className="flex flex-wrap items-center gap-1">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="rounded-full px-3.5 py-2 text-[15px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
          {l.label}
        </Link>
      ))}
      <span className="ms-auto flex items-center gap-4 ps-3">
        <span className="hidden text-[14px] text-ink-3 sm:inline">
          {me.name}, {me.role}
        </span>
        <SignOutButton />
      </span>
    </nav>
  );
}

export default function DashboardLayout({ children }: LayoutProps<'/[lang]/dashboard'>) {
  if (!ACCOUNTS) notFound();
  return (
    <div className="mx-auto max-w-5xl px-5 pt-8">
      <div className="border-b border-hairline pb-3">
        <Suspense fallback={<div className="h-10" />}>
          <Nav />
        </Suspense>
      </div>
      <div className="pt-10">
        <Suspense fallback={<p className="text-[16px] text-ink-3">Loading…</p>}>{children}</Suspense>
      </div>
    </div>
  );
}
