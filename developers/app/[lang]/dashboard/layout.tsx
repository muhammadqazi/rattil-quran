import type { Metadata } from 'next';
import Link from 'next/link';

import { signOutAction } from '@/app/[lang]/dashboard/actions';
import { LangSwitch } from '@/components/nav';
import { AppShell, Brand, sitePalette } from '@/components/shell';
import { ThemeToggle } from '@/components/theme-toggle';
import { PaletteButton } from '@/components/ui/command-palette';
import { Icon } from '@/components/ui/icon';
import { localize } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { requireUser } from '@/lib/session';
import { DASHBOARD_NAV, DOCS_NAV } from '@/lib/site';
import { UI } from '@/lib/ui';

export async function generateMetadata(): Promise<Metadata> {
  const t = UI[await getLang()];
  // Its own pages read "Usage · Dashboard | Rattil Quran Developers".
  return { title: { default: t.dashboard, template: `%s · ${t.dashboard} | ${t.name}` }, robots: { index: false, follow: false } };
}

const ICONS = { '/dashboard': 'key', '/dashboard/usage': 'chart', '/dashboard/account': 'user' } as const;
const DOC_ICONS = { '/docs/quickstart': 'doc', '/docs/authentication': 'shield', '/docs/rate-limits': 'clock' } as const;

// Signed out: straight to the sign-in page, before any of the dashboard is drawn (each page checks again).
export default async function DashboardLayout({ children }: LayoutProps<'/[lang]/dashboard'>) {
  const lang = await getLang();
  const user = await requireUser(lang);
  const t = UI[lang];
  const palette = sitePalette(lang);
  const groups = [
    {
      items: DASHBOARD_NAV.map((n) => ({
        href: localize(lang, n.href),
        label: n.label[lang],
        icon: ICONS[n.href as keyof typeof ICONS],
        exact: n.href === '/dashboard',
      })),
    },
    {
      label: t.docs,
      items: [
        ...DOCS_NAV.filter((n) => n.href in DOC_ICONS).map((n) => ({
          href: localize(lang, n.href),
          label: n.label[lang],
          icon: DOC_ICONS[n.href as keyof typeof DOC_ICONS],
        })),
        { href: localize(lang, '/reference/nearby'), label: t.reference, icon: 'code' as const },
      ],
    },
  ];

  return (
    <AppShell
      label={t.dashboard}
      brand={<Brand />}
      groups={groups}
      palette={palette}
      top={<span>{t.dashboard}</span>}
      end={
        <>
          <PaletteButton text={palette.text} className="hide-sm" />
          <Link href={localize(lang, '/docs/quickstart')} className="pillbtn hide-xs">
            <Icon name="doc" size={16} />
            <span className="pillbtn-text">{t.docs}</span>
          </Link>
          <LangSwitch />
          <ThemeToggle />
        </>
      }
      user={
        <div className="usercard">
          <span className="avatar" aria-hidden>
            {user.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- a small avatar from Google or GitHub
              <img src={user.image} alt="" width={36} height={36} referrerPolicy="no-referrer" />
            ) : (
              user.name.slice(0, 1).toUpperCase() || '·'
            )}
          </span>
          <span className="usercard-text">
            <b>{user.name}</b>
            <span>{user.email}</span>
          </span>
          <form action={signOutAction.bind(null, lang)}>
            <button type="submit" className="iconbtn" aria-label={t.account.signOut} title={t.account.signOut}>
              <Icon name="out" size={17} className="rtl:-scale-x-100" />
            </button>
          </form>
        </div>
      }>
      {children}
    </AppShell>
  );
}
