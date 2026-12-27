'use client';

import { useEffect, useRef } from 'react';

type TurnstileApi = {
  render(el: HTMLElement, options: { sitekey: string; action?: string; theme?: 'auto' | 'light' | 'dark'; size?: 'flexible' | 'normal' | 'compact' }): string;
  reset(id?: string): void;
  remove(id: string): void;
};
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';

let loading: Promise<void> | null = null;
function load(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      reject(new Error('turnstile'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * Cloudflare Turnstile, only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set. The widget adds the hidden
 * cf-turnstile-response field to the form; the action checks it. `answer` is the last reply from
 * the server: each new one means the token was used, so the widget gets a fresh one. `action` names
 * the form; the server accepts the token only for that form (lib/forms/server.ts).
 */
export function Turnstile({ answer, action }: { answer: unknown; action: 'mosque' | 'report' | 'contact' }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !box.current) return;
    let gone = false;
    load()
      .then(() => {
        if (gone || !box.current || !window.turnstile) return;
        widget.current = window.turnstile.render(box.current, { sitekey: TURNSTILE_SITE_KEY, action, theme: 'auto', size: 'flexible' });
      })
      .catch(() => {});
    return () => {
      gone = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [action]);

  useEffect(() => {
    if (answer && widget.current) window.turnstile?.reset(widget.current);
  }, [answer]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={box} className="min-h-[65px]" />;
}
