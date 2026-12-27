import Link from '@/components/link';

import { localize } from '@/lib/i18n/config';
import { getI18n } from '@/lib/i18n/server';
import { JsonLd, breadcrumbs } from '@/lib/seo';

/** Shared frame for the tool pages: breadcrumb, title, one-line purpose, then the tool. */
export async function ToolPage({ slug, title, intro, children, wide }: { slug: string; title: string; intro: string; children: React.ReactNode; wide?: boolean }) {
  const { lang, t } = await getI18n();
  return (
    <div className="px-5">
      <JsonLd
        data={breadcrumbs([
          { name: t.tools.crumb, path: localize(lang, '/tools') },
          { name: title, path: localize(lang, `/tools/${slug}`) },
        ])}
      />
      <header className="mx-auto max-w-2xl pt-14 text-center sm:pt-16">
        <nav aria-label="Breadcrumb" className="text-[14px] text-ink-3">
          <Link href="/tools" className="hover:text-accent">
            {t.tools.crumb}
          </Link>
        </nav>
        <h1 className="mt-6 text-[clamp(32px,5vw,48px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{title}</h1>
        <p className="mt-4 text-[18px] leading-relaxed text-ink-2">{intro}</p>
      </header>
      <div className={`mx-auto mt-12 ${wide ? 'max-w-4xl' : 'max-w-2xl'}`}>{children}</div>
    </div>
  );
}
