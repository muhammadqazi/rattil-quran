'use client';

import { useEffect, useSyncExternalStore } from 'react';

import { Icon } from './ui/icon';
import { useUi } from './use-lang';

// The theme, as set on <html data-theme> by the inline script in app/layout.tsx and by this toggle.
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => obs.disconnect();
}
const useTheme = () =>
  useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
    () => null,
  );

/** Light / dark switch. Follows the system until the reader picks one, then remembers it. */
export function ThemeToggle() {
  const theme = useTheme();
  const t = useUi();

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
    <button type="button" onClick={toggle} aria-label={dark ? t.toLight : t.toDark} className="iconbtn ring">
      <Icon name={dark ? 'sun' : 'moon'} size={17} />
    </button>
  );
}
