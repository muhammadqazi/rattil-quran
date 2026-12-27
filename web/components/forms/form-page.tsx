import { JsonLd, breadcrumbs } from '@/lib/seo';
import { absolute } from '@/lib/site';
import { bindings } from '@/lib/cf';

import { DevNotice } from './fields';

/**
 * A page holding one of the forms, laid out like ProsePage (components/prose-page.tsx) but without
 * its prose styles, which would reach into the form's own lists and links.
 */
export async function FormPage({ title, path, intro, table, children }: { title: string; path: string; intro: React.ReactNode; table: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-2xl px-5 pb-10 pt-14 sm:pt-20">
      <JsonLd
        data={[
          breadcrumbs([{ name: title, path }]),
          { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: absolute(path), inLanguage: 'en', isPartOf: { '@type': 'WebSite', name: 'Rattil Quran', url: absolute('/') } },
        ]}
      />
      <h1 className="text-[clamp(34px,5vw,48px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{title}</h1>
      <div className="mt-4 space-y-3 text-[18px] leading-relaxed text-ink-2 [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline">{intro}</div>
      <div className="mt-10">
        <DevNotice show={await missingInDev(table)} />
        {children}
      </div>
    </article>
  );
}

/** In next dev only: is the form's table (or the database binding) missing? */
async function missingInDev(table: string): Promise<boolean> {
  if (process.env.NODE_ENV !== 'development') return false;
  const env = await bindings();
  if (!env?.MOSQUES_DB) return true;
  try {
    await env.MOSQUES_DB.prepare(`SELECT 1 FROM ${table} LIMIT 1`).all();
    return false;
  } catch {
    return true;
  }
}
