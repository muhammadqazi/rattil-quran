import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';
import Link from '@/components/link';

import { Eyebrow } from '@/components/ui/layout';
import { JsonLd, breadcrumbs } from '@/lib/seo';
import { publishedPosts, readingMinutes } from '@/lib/posts';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/blog',
  title: 'Articles on Reading and Living the Quran',
  description: 'Articles on reading, understanding and living with the Quran, reviewed by our moderators before they are published.',
});

const date = (d: Date) => new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);

export default async function Blog() {
  const posts = await publishedPosts();
  const [lead, ...rest] = posts;
  return (
    <div className="px-5">
      <JsonLd data={breadcrumbs([{ name: 'Articles', path: '/blog' }])} />
      <header className="mx-auto max-w-6xl pt-14 sm:pt-20">
        <Eyebrow>Articles</Eyebrow>
        <h1 className="mt-4 max-w-3xl text-[clamp(36px,6vw,64px)] leading-[1.05] tracking-[-0.02em] text-ink font-semibold">Reading, understanding and living with the Quran</h1>
        <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-2">Every article is checked by a moderator, and every reference against its source, before it’s published.</p>
      </header>

      {!lead ? (
        <p className="mx-auto mt-16 max-w-6xl text-[17px] text-ink-2">The first articles are being written. Check back soon.</p>
      ) : (
        <div className="mx-auto mt-14 max-w-6xl">
          <Link href={`/blog/${lead.slug}`} className="group block rounded-[20px] border border-hairline bg-surface p-8 transition-colors hover:border-accent sm:p-12">
            <p className="text-[14px] text-ink-3">
              {date(lead.publishedAt)}, {readingMinutes(lead.body)} min read
            </p>
            <h2 className="mt-3 max-w-3xl text-[clamp(28px,4vw,44px)] leading-[1.1] text-ink group-hover:text-ink-2 font-semibold tracking-[-0.02em]">{lead.title}</h2>
            {lead.summary && <p className="mt-4 max-w-2xl text-[18px] leading-relaxed text-ink-2">{lead.summary}</p>}
            <p className="mt-6 text-[15px] text-ink-3">by {lead.author}</p>
          </Link>
          {rest.length > 0 && (
            <ul className="mt-6 grid gap-6 md:grid-cols-2">
              {rest.map((p) => (
                <li key={p.slug}>
                  <Link href={`/blog/${p.slug}`} className="group block h-full rounded-[20px] border border-hairline p-7 transition-colors hover:border-accent">
                    <p className="text-[13px] text-ink-3">
                      {date(p.publishedAt)}, {readingMinutes(p.body)} min read
                    </p>
                    <h2 className="mt-2 text-[24px] leading-tight text-ink group-hover:text-ink-2 font-semibold tracking-[-0.02em]">{p.title}</h2>
                    {p.summary && <p className="mt-3 text-[16px] leading-relaxed text-ink-2">{p.summary}</p>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
