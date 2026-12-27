import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';
import Link from '@/components/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { Markdown } from '@/components/account/markdown';
import { JsonLd, breadcrumbs, organization } from '@/lib/seo';
import { publishedPost, publishedPosts, readingMinutes } from '@/lib/posts';
import { absolute } from '@/lib/site';

export async function generateStaticParams() {
  const posts = await publishedPosts();
  // Cache Components needs at least one sample; before any article exists, a placeholder that 404s.
  return posts.length ? posts.map((p) => ({ slug: p.slug })) : [{ slug: '__placeholder__' }];
}

export async function generateMetadata({ params }: PageProps<'/[lang]/blog/[slug]'>): Promise<Metadata> {
  const p = await publishedPost((await params).slug);
  if (!p) return {};
  const base = pageMeta({ lang: 'en', english: true, path: `/blog/${p.slug}`, title: p.title, description: p.summary || p.title });
  return {
    ...base,
    openGraph: { ...base.openGraph, type: 'article', publishedTime: p.publishedAt.toISOString(), authors: [p.author] },
  };
}

const date = (d: Date) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);

async function Article({ params }: { params: PageProps<'/[lang]/blog/[slug]'>['params'] }) {
  const p = await publishedPost((await params).slug);
  if (!p) notFound();
  return (
    <article className="mx-auto max-w-2xl px-5 pt-14 sm:pt-20">
      <JsonLd
        data={[
          breadcrumbs([
            { name: 'Articles', path: '/blog' },
            { name: p.title, path: `/blog/${p.slug}` },
          ]),
          {
            '@context': 'https://schema.org',
            '@type': 'Article',
            headline: p.title,
            description: p.summary,
            datePublished: p.publishedAt.toISOString(),
            dateModified: p.updatedAt.toISOString(),
            author: { '@type': 'Person', name: p.author },
            publisher: organization,
            mainEntityOfPage: absolute(`/blog/${p.slug}`),
          },
        ]}
      />
      <Link href="/blog" className="text-[14px] text-ink-3 hover:text-accent">
        All articles
      </Link>
      <h1 className="mt-6 text-[clamp(34px,5.4vw,54px)] leading-[1.08] tracking-[-0.02em] text-ink font-semibold">{p.title}</h1>
      <p className="mt-4 text-[15px] text-ink-3">
        {p.author}, {date(p.publishedAt)}, {readingMinutes(p.body)} min read
      </p>
      {p.summary && <p className="mt-8 text-[21px] leading-relaxed text-ink">{p.summary}</p>}
      <div className="mt-8">
        <Markdown>{p.body}</Markdown>
      </div>
    </article>
  );
}

/** An unknown or unpublished article is a real 404, decided before the Suspense boundary (see the verse page). */
export default async function ArticlePage({ params }: PageProps<'/[lang]/blog/[slug]'>) {
  if (!(await publishedPost((await params).slug))) notFound();
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <Article params={params} />
    </Suspense>
  );
}
