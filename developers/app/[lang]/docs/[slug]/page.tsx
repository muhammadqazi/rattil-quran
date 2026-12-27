import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { Markdown } from '@/components/markdown';
import { Pager } from '@/components/pager';
import { docSlugs, readDoc } from '@/lib/content';
import { LANGUAGES, alternates } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { UI } from '@/lib/ui';

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await docSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<'/[lang]/docs/[slug]'>): Promise<Metadata> {
  const lang = await getLang();
  const doc = await readDoc(lang, `docs/${(await params).slug}`);
  if (!doc) return {};
  const meta = alternates(lang, `/docs/${doc.slug}`);
  return {
    title: doc.title,
    description: doc.description,
    alternates: meta,
    openGraph: { title: doc.title, description: doc.description, url: meta.canonical, locale: LANGUAGES[lang].og },
  };
}

export default async function DocPage({ params }: PageProps<'/[lang]/docs/[slug]'>) {
  const lang = await getLang();
  const doc = await readDoc(lang, `docs/${(await params).slug}`);
  if (!doc) notFound();
  return (
    <main className="dmain" id="main">
      <article className="doc">
        <div className="crumb">
          <span>{UI[lang].docs}</span>
        </div>
        <div className="page-title">
          <h1>{doc.title}</h1>
        </div>
        {doc.description && <p className="lead">{doc.description}</p>}
        <Markdown>{doc.body}</Markdown>
        <Pager href={`/docs/${doc.slug}`} />
      </article>
    </main>
  );
}
