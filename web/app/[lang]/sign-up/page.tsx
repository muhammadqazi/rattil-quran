import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { AuthForm } from '@/components/account/auth-form';
import { socialProviders } from '@/lib/auth';
import { ACCOUNTS } from '@/lib/features';

export const metadata: Metadata = {
  title: 'Create your account',
  robots: { index: false },
};

export default function Page() {
  if (!ACCOUNTS) notFound();
  return (
    <div className="px-5 pb-10 pt-16">
      <header className="mx-auto max-w-sm text-center">
        <h1 className="text-[clamp(32px,5vw,42px)] leading-tight tracking-[-0.02em] text-ink font-semibold">Create your account</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-ink-2">An account is optional. It keeps your bookmarks across devices, and lets writers send articles for review.</p>
      </header>
      <div className="mt-10">
        <Suspense>
          <AuthForm mode="sign-up" social={socialProviders} />
        </Suspense>
      </div>
    </div>
  );
}
