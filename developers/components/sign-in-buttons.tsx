'use client';

import { useEffect, useRef, useState } from 'react';

import { authClient } from '@/lib/auth-client';
import { localize } from '@/lib/i18n';

import { Alert } from './ui/alert';
import { useLang, useUi } from './use-lang';

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    let s = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    if (!s) {
      s = document.createElement('script');
      s.src = SCRIPT;
      s.async = true;
      document.head.appendChild(s);
    }
    s.addEventListener('load', () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile'))));
    s.addEventListener('error', () => reject(new Error('turnstile')));
  });
}

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);
const GitHubIcon = () => (
  <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
    <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.68-1.28-1.68-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
  </svg>
);

/** Google and GitHub buttons, each only when the server has its keys; Turnstile first when it's on. */
export function SignInButtons({
  google,
  github,
  turnstileSiteKey,
  next = null,
}: {
  google: boolean;
  github: boolean;
  turnstileSiteKey: string | null;
  /** Checked by the sign-in page (admin pages only). */
  next?: string | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState<'google' | 'github' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lang = useLang();
  const t = useUi().signIn;
  const noTurnstile = t.noTurnstile;

  useEffect(() => {
    if (!turnstileSiteKey) return;
    let cancelled = false;
    loadTurnstile()
      .then((ts) => {
        if (cancelled || !box.current) return;
        widget.current = ts.render(box.current, {
          sitekey: turnstileSiteKey,
          action: 'sign-in',
          theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
          callback: (t: string) => setToken(t),
          'expired-callback': () => setToken(null),
          'error-callback': () => setToken(null),
        });
      })
      .catch(() => setError(noTurnstile));
    return () => {
      cancelled = true;
      if (widget.current) window.turnstile?.remove(widget.current);
    };
  }, [turnstileSiteKey, noTurnstile]);

  const signIn = async (provider: 'google' | 'github') => {
    setBusy(provider);
    setError(null);
    const { error } = await authClient.signIn.social({
      provider,
      // Back to the dashboard in the page's language. The OAuth callbacks (/api/auth/callback/…) stay the same.
      callbackURL: next ?? localize(lang, '/dashboard'),
      errorCallbackURL: next ? `/sign-in?next=${encodeURIComponent(next)}` : localize(lang, '/sign-in'),
      fetchOptions: token ? { headers: { 'x-captcha-response': token } } : undefined,
    });
    // On success the browser is on its way to Google or GitHub; only a failure comes back here.
    if (error) {
      setBusy(null);
      setToken(null);
      window.turnstile?.reset(widget.current ?? undefined);
      setError(lang === 'en' ? error.message || t.notStarted : t.notStarted);
    }
  };

  const waiting = Boolean(turnstileSiteKey) && !token;
  return (
    <div className="flex flex-col gap-3">
      {turnstileSiteKey && <div ref={box} className="flex min-h-[65px] justify-center" />}
      {google && (
        <button type="button" className="btn btn-primary btn-lg w-full" disabled={waiting || busy !== null} onClick={() => signIn('google')}>
          <GoogleIcon />
          {busy === 'google' ? t.openingGoogle : t.google}
        </button>
      )}
      {github && (
        <button type="button" className="btn btn-lg w-full" disabled={waiting || busy !== null} onClick={() => signIn('github')}>
          <GitHubIcon />
          {busy === 'github' ? t.openingGithub : t.github}
        </button>
      )}
      {waiting && !error && <p className="text-center text-[14.5px] text-ink-3">{t.checking}</p>}
      {error && <Alert tone="warn">{error}</Alert>}
    </div>
  );
}
