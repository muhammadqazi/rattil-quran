'use client';

import { useEffect } from 'react';

import { useTheme } from '@/lib/client-stores';

import { useI18n } from './i18n';

/** Light / dark switch. Follows the system until the reader picks one, then remembers it. */
export function ThemeToggle() {
  const theme = useTheme();
  const { ui } = useI18n();

  // Until a choice is saved, follow the system setting as it changes.
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const follow = () => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem('theme');
      } catch {}
      if (!saved) document.documentElement.dataset.theme = mq.matches ? 'dark' : 'light';
    };
    mq.addEventListener('change', follow);
    return () => mq.removeEventListener('change', follow);
  }, []);

  const toggle = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.classList.add('theme-fading');
    root.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {}
    window.setTimeout(() => root.classList.remove('theme-fading'), 320);
  };

  const dark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? ui.theme.light : ui.theme.dark}
      className="grid size-10 shrink-0 place-items-center rounded-full border border-hairline text-ink transition-colors hover:border-ink-3">
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4.2" />
            <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" strokeLinecap="round" />
          </>
        ) : (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" strokeLinejoin="round" />
        )}
      </svg>
    </button>
  );
}
