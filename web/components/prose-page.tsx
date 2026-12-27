import { JsonLd, breadcrumbs } from '@/lib/seo';
import { absolute } from '@/lib/site';

/** A plain reading page for policies, help and credits, with its breadcrumb and WebPage data. */
export function ProsePage({ title, path, intro, children }: { title: string; path: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-2xl px-5 pb-10 pt-14 sm:pt-20">
      <JsonLd
        data={[
          breadcrumbs([{ name: title, path }]),
          { '@context': 'https://schema.org', '@type': 'WebPage', name: title, url: absolute(path), inLanguage: 'en', isPartOf: { '@type': 'WebSite', name: 'Rattil Quran', url: absolute('/') } },
        ]}
      />
      <h1 className="text-[clamp(34px,5vw,48px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{title}</h1>
      {intro && <div className="mt-4 text-[18px] leading-relaxed text-ink-2">{intro}</div>}
      <div className="mt-10 space-y-5 text-[17px] leading-[1.75] text-ink-2 [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline [&_h2]:mt-12 [&_h2]:text-[24px] [&_h2]:leading-snug [&_h2]:text-ink [&_li]:ps-1 [&_strong]:font-normal [&_strong]:text-ink [&_ul]:list-disc [&_ul]:space-y-2.5 [&_ul]:ps-5">
        {children}
      </div>
    </article>
  );
}
