'use client';

import { usePathname } from 'next/navigation';

import Link from '@/components/link';
import { useI18n } from '@/components/i18n';

/** The header's links; the page you're on is marked (aria-current) and drawn in the text colour. */
export function NavLinks({ items }: { items: { href: string; label: string; tier: number }[] }) {
  const path = usePathname();
  const { href: localize } = useI18n();
  return (
    <ul className="flex items-center gap-7">
      {items.map((n) => {
        const to = localize(n.href);
        const here = to.startsWith('/') && (path === to || path.startsWith(`${to}/`));
        return (
          <li key={n.href} className={n.tier === 2 ? 'hidden xl:block' : ''}>
            <Link
              href={n.href}
              aria-current={here ? 'page' : undefined}
              className={`whitespace-nowrap text-[15px] transition-colors ${here ? 'font-semibold text-ink' : 'font-medium text-ink-2 hover:text-ink'}`}>
              {n.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
