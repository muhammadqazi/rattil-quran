import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import type { AppLink } from '@/components/nav';
import { AppShell, Brand } from '@/components/shell';
import { ThemeToggle } from '@/components/theme-toggle';
import { PaletteButton, type PaletteItem, type PaletteSearch, type PaletteText } from '@/components/ui/command-palette';
import { Icon } from '@/components/ui/icon';
import { counts } from '@/lib/admin/data';
import { can, ROLE_LABEL } from '@/lib/admin/roles';
import { requireStaff } from '@/lib/admin/staff';
import { getLang } from '@/lib/lang';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

const PALETTE_TEXT: PaletteText = {
  open: 'Search mosques, requests and people',
  title: 'Go to',
  placeholder: 'A page, or a mosque name, email or id…',
  empty: 'Nothing matches.',
  close: 'Close search',
  shortcut: '⌘K',
};

/** The staff panel. English only; anyone who isn't staff gets a plain 404. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if ((await getLang()) !== 'en') notFound();
  const staff = await requireStaff('overview');
  const c = await counts();
  const r = staff.role;
  const work: AppLink[] = [
    { href: '/admin', label: 'Overview', exact: true },
    { href: '/admin/requests', label: 'Mosque requests', count: c.requests + (r === 'super_admin' ? c.escalated : 0) },
    { href: '/admin/reports', label: 'Problem reports', count: c.reports, strong: c.urgent > 0 },
    { href: '/admin/messages', label: 'Messages', count: c.messages },
  ];
  const data: AppLink[] = [
    { href: '/admin/mosques', label: 'Mosques' },
    { href: '/admin/changes', label: r === 'super_admin' ? 'Managers’ asks' : 'My asks', count: r === 'super_admin' ? c.changes : 0 },
  ];
  const people: AppLink[] = [
    ...(can(r, 'developers') ? [{ href: '/admin/developers', label: 'Developers' }] : []),
    ...(can(r, 'team') ? [{ href: '/admin/team', label: 'Team' }] : []),
    ...(can(r, 'activity') ? [{ href: '/admin/activity', label: 'Activity log' }] : []),
  ];
  const groups = [
    { label: 'Inbox', items: work },
    { label: 'Data', items: data },
    ...(people.length ? [{ label: 'People', items: people }] : []),
  ];

  // ⌘K: every page in the sidebar, then a search of mosques (and people, for those who may see them).
  const items: PaletteItem[] = groups.flatMap((g) => g.items.map((it) => ({ label: it.label, href: it.href, group: g.label })));
  const searches: PaletteSearch[] = [
    { label: 'Search mosques for “{q}”', href: '/admin/mosques?q={q}', group: 'Search' },
    ...(can(r, 'developers') ? [{ label: 'Search developers for “{q}”', href: '/admin/developers?q={q}', group: 'Search' }] : []),
    ...(can(r, 'activity') ? [{ label: 'Activity by “{q}”', href: '/admin/activity?actor={q}', group: 'Search' }] : []),
  ];

  const bell = c.urgent > 0 ? `Problem reports, ${c.urgent} about the Quran text` : 'Problem reports';
  return (
    <AppShell
      wide
      label="Admin"
      brand={<Brand label="Admin" href="/admin" />}
      groups={groups}
      palette={{ items, searches, text: PALETTE_TEXT }}
      top={<PaletteButton text={PALETTE_TEXT} wide className="hide-sm" />}
      end={
        <>
          <Link href="/" className="app-top-link hide-xs">
            Developer portal
          </Link>
          <Link href="/admin/reports" className="iconbtn ring bell" aria-label={bell} title={bell}>
            <Icon name="bell" size={17} />
            {c.urgent > 0 && <span className="dot" aria-hidden />}
          </Link>
          <ThemeToggle />
        </>
      }
      user={
        <div className="usercard">
          <span className="avatar" aria-hidden>
            {(staff.name || staff.email).slice(0, 1).toUpperCase()}
          </span>
          <span className="usercard-text">
            <b>{staff.email}</b>
            <span>{ROLE_LABEL[r]}</span>
          </span>
        </div>
      }>
      {children}
    </AppShell>
  );
}
