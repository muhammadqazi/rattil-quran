import Link from 'next/link';

import { localize } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { DOCS_NAV, REFERENCE_NAV } from '@/lib/site';
import { UI } from '@/lib/ui';

const ORDER = [...DOCS_NAV, ...REFERENCE_NAV];

/** Previous and next page, through the docs and then the reference. `href` is the English path. */
export async function Pager({ href }: { href: string }) {
  const lang = await getLang();
  const t = UI[lang].pager;
  const i = ORDER.findIndex((p) => p.href === href);
  const prev = i > 0 ? ORDER[i - 1] : null;
  const next = i >= 0 && i < ORDER.length - 1 ? ORDER[i + 1] : null;
  return (
    <nav className="pager" aria-label={t.label}>
      {prev && (
        <Link href={localize(lang, prev.href)} rel="prev">
          <small>{t.prev}</small>
          <span>{prev.label[lang]}</span>
        </Link>
      )}
      {next && (
        <Link href={localize(lang, next.href)} rel="next" className="next">
          <small>{t.next}</small>
          <span>{next.label[lang]}</span>
        </Link>
      )}
    </nav>
  );
}
