import Link from 'next/link';

/**
 * Tabs that are links (each tab is its own address, so the server draws the right list): a row
 * with a hairline under it, the current one underlined in the text colour, with an optional count.
 * For tabs that switch a panel in place, see Segmented in ./segmented.tsx.
 */
export function LinkTabs({ label, tabs }: { label: string; tabs: { href: string; label: string; current: boolean; count?: number }[] }) {
  return (
    <nav className="ui-tabs" aria-label={label}>
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} aria-current={t.current ? 'page' : undefined}>
          {t.label}
          {Boolean(t.count) && <span className="ui-tabs-count">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
