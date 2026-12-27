'use client';

import Link from 'next/link';
import { useEffect } from 'react';

import { localize, switchPath } from '@/lib/i18n';
import type { NavItem } from '@/lib/site';

import { Count } from './ui/chip';
import { Icon, type IconName } from './ui/icon';
import { useLang, useSitePath, useUi } from './use-lang';

/** Docs / API reference / Dashboard in the top bar, with the current section marked. */
export function MainNav({ className = '' }: { className?: string }) {
  const path = useSitePath();
  const lang = useLang();
  const t = useUi();
  const tabs = [
    { href: '/docs/quickstart', match: '/docs', label: t.docs },
    { href: '/reference/nearby', match: '/reference', label: t.reference },
    { href: '/dashboard', match: '/dashboard', label: t.dashboard },
  ];
  return (
    <nav className={`topnav ${className}`} aria-label={t.sections}>
      {tabs.map((tab) => (
        <Link key={tab.href} href={localize(lang, tab.href)} aria-current={path.startsWith(tab.match) ? 'page' : undefined}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

/** One group of docs sidebar links. */
export function NavGroup({ label, items }: { label: string; items: NavItem[] }) {
  const path = useSitePath();
  const lang = useLang();
  return (
    <div className="nav-group">
      <span className="label">{label}</span>
      <ul>
        {items.map((it) => (
          <li key={it.href}>
            <Link href={localize(lang, it.href)} aria-current={!it.href.includes('#') && it.href === path ? 'page' : undefined}>
              {it.method && <span className="method">{it.method}</span>}
              <span>{it.label[lang]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export type AppLink = { href: string; label: string; icon?: IconName; count?: number; strong?: boolean; exact?: boolean };

/**
 * The sidebar of the dashboard and the admin panel: groups of links, each with an optional icon tile
 * and a count of what waits there. `href` is the address as written (already in the page's language).
 */
export function AppNav({ groups }: { groups: { label?: string; items: AppLink[] }[] }) {
  const path = useSitePath();
  const here = (href: string, exact?: boolean) => {
    const plain = href.replace(/^\/ar(?=\/|$)/, '') || '/';
    const clean = plain.split(/[?#]/)[0];
    return exact ? path === clean : path === clean || path.startsWith(`${clean}/`);
  };
  return (
    <>
      {groups.map((g, gi) => (
        <div className="app-group" key={g.label ?? gi}>
          {g.label && <span className="app-group-label">{g.label}</span>}
          <ul>
            {g.items.map((it) => {
              const current = here(it.href, it.exact);
              return (
                <li key={it.href}>
                  <Link href={it.href} aria-current={current ? 'page' : undefined}>
                    {it.icon && (
                      <span className="app-tile" aria-hidden>
                        <Icon name={it.icon} size={15} />
                      </span>
                    )}
                    <span className="flex-1 truncate">{it.label}</span>
                    {Boolean(it.count) && <Count n={it.count!} strong={it.strong} label={`${it.count} waiting`} />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}

/**
 * The same page in the other language, as a pill with a globe. A plain link: the language is the
 * root of every page (app/[lang]), so switching loads the whole page with its own <html lang dir>.
 */
export function LangSwitch() {
  const path = useSitePath();
  const lang = useLang();
  const t = useUi();
  const to = lang === 'ar' ? 'en' : 'ar';
  return (
    <a href={switchPath(path, to)} hrefLang={to} className="pillbtn" title={t.other.title}>
      <Icon name="globe" size={16} />
      <span lang={to} className="pillbtn-text">
        {t.other.label}
      </span>
    </a>
  );
}

/**
 * Opens the drawer (the sidebar, or the site menu on pages without one) on narrow screens. Closes on
 * navigation, on a link inside it, and on Escape (focus comes back to the button).
 */
export function MenuButton({ controls }: { controls: string }) {
  const path = useSitePath();
  const t = useUi();

  useEffect(() => {
    document.body.classList.remove('nav-open');
    document.querySelector('[data-menu]')?.setAttribute('aria-expanded', 'false');
  }, [path]);

  useEffect(() => {
    const close = (e: Event) => {
      const btn = document.querySelector<HTMLButtonElement>('[data-menu]');
      if (!document.body.classList.contains('nav-open')) return;
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
      if (e.type === 'click' && !(e.target as Element).closest('[data-drawer] a')) return;
      document.body.classList.remove('nav-open');
      btn?.setAttribute('aria-expanded', 'false');
      if (e instanceof KeyboardEvent) btn?.focus();
    };
    document.addEventListener('keydown', close);
    document.addEventListener('click', close);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('click', close);
    };
  }, []);

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const open = document.body.classList.toggle('nav-open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
    if (open) document.querySelector<HTMLAnchorElement>(`#${controls} a`)?.focus();
  };

  return (
    <button type="button" className="iconbtn menu-btn" data-menu aria-controls={controls} aria-expanded="false" aria-label={t.menu} onClick={toggle}>
      <Icon name="menu" size={20} strokeWidth={1.6} />
    </button>
  );
}
