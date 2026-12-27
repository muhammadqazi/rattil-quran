'use client';

import Link from '@/components/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { authClient } from '@/lib/auth-client';

const field =
  'h-12 w-full rounded-2xl border border-hairline bg-surface px-4 text-[16px] text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none';

/** Sign in or create an account, by email and password or with Google / Apple when set up. */
export function AuthForm({ mode, social }: { mode: 'sign-in' | 'sign-up'; social: { google: boolean; apple: boolean } }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next')?.startsWith('/') ? params.get('next')! : '/dashboard';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (form: FormData) => {
    setBusy(true);
    setError('');
    const email = String(form.get('email'));
    const password = String(form.get('password'));
    const res =
      mode === 'sign-in'
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: String(form.get('name')) });
    setBusy(false);
    if (res.error) {
      setError(
        res.error.status === 401
          ? 'That email and password don’t match an account.'
          : res.error.message ?? 'Something went wrong. Please try again.',
      );
      return;
    }
    router.push(next);
    router.refresh();
  };

  const socialSignIn = (provider: 'google' | 'apple') => authClient.signIn.social({ provider, callbackURL: next });

  return (
    <div className="mx-auto w-full max-w-sm">
      {(social.google || social.apple) && (
        <div className="space-y-3">
          {social.apple && (
            <button type="button" onClick={() => socialSignIn('apple')} className="h-12 w-full rounded-full bg-ink text-[16px] font-semibold text-page">
              Continue with Apple
            </button>
          )}
          {social.google && (
            <button type="button" onClick={() => socialSignIn('google')} className="h-12 w-full rounded-2xl border border-hairline bg-surface text-[16px] text-ink">
              Continue with Google
            </button>
          )}
          <p className="py-2 text-center text-[13px] text-ink-3">or with your email</p>
        </div>
      )}
      <form action={submit} className="space-y-3">
        {mode === 'sign-up' && (
          <label className="block">
            <span className="mb-1.5 block text-[14px] text-ink-2">Your name</span>
            <input name="name" required autoComplete="name" className={field} />
          </label>
        )}
        <label className="block">
          <span className="mb-1.5 block text-[14px] text-ink-2">Email</span>
          <input name="email" type="email" required autoComplete="email" className={field} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[14px] text-ink-2">Password</span>
          <input
            name="password"
            type="password"
            required
            minLength={mode === 'sign-up' ? 10 : undefined}
            autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
            className={field}
          />
          {mode === 'sign-up' && <span className="mt-1.5 block text-[13px] text-ink-3">At least 10 characters.</span>}
        </label>
        {error && (
          <p role="alert" className="rounded-2xl bg-wash px-4 py-3 text-[15px] text-ink">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="mt-2 h-12 w-full rounded-full bg-accent text-[16px] font-semibold text-on-accent transition-transform duration-150 active:scale-[0.98] disabled:opacity-60">
          {busy ? 'One moment…' : mode === 'sign-in' ? 'Sign in' : 'Create account'}
        </button>
      </form>
      <p className="mt-6 text-center text-[15px] text-ink-2">
        {mode === 'sign-in' ? (
          <>
            New here?{' '}
            <Link href={`/sign-up?next=${encodeURIComponent(next)}`} className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
