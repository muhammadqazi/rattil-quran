import Link from 'next/link';

import { localize, type Locale } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { DOCS_NAV, REFERENCE_NAV, SITE } from '@/lib/site';
import { UI } from '@/lib/ui';

import { Logo } from './logo';
import { AppNav, LangSwitch, MainNav, MenuButton, NavGroup, type AppLink } from './nav';
import { ThemeToggle } from './theme-toggle';
import { CommandPalette, PaletteButton, type PaletteItem, type PaletteSearch, type PaletteText } from './ui/command-palette';

/*
 * Three frames, as in the design boards:
 * - SitePage: the top bar and the footer (home, sign-in, terms, privacy, 404, joining the team).
 * - DocsShell: the top bar, a sidebar with ⌘K search, and the page (docs and the API reference).
 * - AppShell: a sidebar with the logo and the user, a top bar, and the page (dashboard and admin).
 */

/** رتّل and the word Developers (or another label), linking home. */
export async function Brand({ label, href }: { label?: string; href?: string } = {}) {
  const lang = await getLang();
  const t = UI[lang];
  return (
    <Link href={href ?? localize(lang, '/')} className="brand" aria-label={`${t.name}, ${t.home}`}>
      <Logo size={22} />
      <span className="brand-label">{label ?? t.suffix}</span>
    </Link>
  );
}

/** The top bar: logo, Docs / API reference / Dashboard, the language and theme pills, Get a key. */
export async function SiteHeader({ drawer = 'site-menu' }: { drawer?: string }) {
  const lang = await getLang();
  const t = UI[lang];
  return (
    <header className="topbar">
      <Brand />
      <MainNav className="hide-sm" />
      <div className="topbar-end">
        <LangSwitch />
        <ThemeToggle />
        <Link href={localize(lang, '/dashboard')} className="btn btn-primary btn-sm hide-xs">
          {t.getKey}
        </Link>
        <MenuButton controls={drawer} />
      </div>
    </header>
  );
}

/** On narrow screens, the top bar's links in a full-screen menu (pages without a sidebar). */
async function SiteMenu() {
  const lang = await getLang();
  const t = UI[lang];
  return (
    <nav id="site-menu" className="drawer" data-drawer aria-label={t.menu}>
      <MainNav className="topnav-stack" />
      <Link href={localize(lang, '/dashboard')} className="btn btn-primary">
        {t.getKey}
      </Link>
    </nav>
  );
}

/** A page with the top bar and (unless `footer` is false) the footer. The page draws its own <main id="main">. */
export async function SitePage({ children, footer = true }: { children: React.ReactNode; footer?: boolean }) {
  return (
    <>
      <SiteHeader />
      <SiteMenu />
      {children}
      {footer && <Footer />}
    </>
  );
}

/** ⌘K for the docs, the reference and the dashboard: every page of those, in the page's language. */
export function sitePalette(lang: Locale): { items: PaletteItem[]; text: PaletteText } {
  const t = UI[lang];
  const g = t.search.group;
  const items: PaletteItem[] = [
    ...DOCS_NAV.map((n) => ({ label: n.label[lang], href: localize(lang, n.href), group: g.docs, keywords: n.label.en })),
    ...REFERENCE_NAV.map((n) => ({ label: n.label[lang], href: localize(lang, n.href), group: g.reference, hint: n.method, keywords: n.label.en })),
    { label: t.dash.keys, href: localize(lang, '/dashboard'), group: g.dashboard, keywords: 'keys api key' },
    { label: t.dash.usage, href: localize(lang, '/dashboard/usage'), group: g.dashboard, keywords: 'usage requests' },
    { label: t.dash.account, href: localize(lang, '/dashboard/account'), group: g.dashboard, keywords: 'account sign out delete' },
  ];
  return { items, text: { ...t.search } };
}

/** The docs and the API reference: top bar, sidebar (search, then the two groups), the page. */
export async function DocsShell({ section, children }: { section: 'docs' | 'reference'; children: React.ReactNode }) {
  const lang = await getLang();
  const t = UI[lang];
  const palette = sitePalette(lang);
  return (
    <>
      <SiteHeader drawer="sidebar" />
      <div className={section === 'reference' ? 'docs-layout ref' : 'docs-layout'}>
        <aside className="docs-side drawer-side" id="sidebar" data-drawer aria-label={t.documentation}>
          <MainNav className="topnav-stack show-sm" />
          <PaletteButton text={palette.text} />
          <NavGroup label={t.docs} items={DOCS_NAV} />
          <NavGroup label={t.reference} items={REFERENCE_NAV} />
        </aside>
        {children}
      </div>
      <Footer />
      <CommandPalette items={palette.items} text={palette.text} />
    </>
  );
}

/**
 * The dashboard and the admin panel: sidebar (logo, groups of links, who is signed in) and a top bar
 * with `top` at its start and `end` at its end. Draws <main id="main"> around the page.
 */
export async function AppShell({
  brand,
  groups,
  user,
  top,
  end,
  palette,
  label,
  children,
  wide = false,
}: {
  brand: React.ReactNode;
  groups: { label?: string; items: AppLink[] }[];
  user: React.ReactNode;
  top?: React.ReactNode;
  end?: React.ReactNode;
  palette?: { items: PaletteItem[]; searches?: PaletteSearch[]; text: PaletteText };
  /** The sidebar's name for screen readers. */
  label: string;
  children: React.ReactNode;
  /** Narrower sidebar (the admin). */
  wide?: boolean;
}) {
  return (
    <div className={`app${wide ? ' app-admin' : ''}`}>
      <aside className="app-side drawer-side" id="app-drawer" data-drawer aria-label={label}>
        <div className="app-brand">{brand}</div>
        <nav aria-label={label} className="app-nav">
          <AppNav groups={groups} />
        </nav>
        <div className="app-user">{user}</div>
      </aside>
      <div className="app-body">
        <header className="app-top">
          <MenuButton controls="app-drawer" />
          <div className="app-top-start">{top}</div>
          <div className="app-top-end">{end}</div>
        </header>
        <main id="main" className="app-main">
          {children}
        </main>
      </div>
      {palette && <CommandPalette items={palette.items} searches={palette.searches} text={palette.text} />}
    </div>
  );
}

/** The footer: logo, a line, and the site's links. */
export async function Footer() {
  const lang = await getLang();
  const t = UI[lang].footer;
  const links = [
    { href: localize(lang, '/docs/quickstart'), label: t.docs },
    { href: localize(lang, '/terms'), label: t.terms },
    { href: localize(lang, '/privacy'), label: t.privacy },
    { href: SITE.contact, label: t.contact },
    { href: SITE.health, label: t.status },
    { href: SITE.website, label: 'ratilquran.com' },
  ];
  return (
    <footer className="foot">
      <Brand />
      <span className="foot-line">{t.tagline}</span>
      <nav aria-label={t.label}>
        <ul>
          {links.map((l) => (
            <li key={l.href}>{l.href.startsWith('/') ? <Link href={l.href}>{l.label}</Link> : <a href={l.href}>{l.label}</a>}</li>
          ))}
        </ul>
      </nav>
    </footer>
  );
}
