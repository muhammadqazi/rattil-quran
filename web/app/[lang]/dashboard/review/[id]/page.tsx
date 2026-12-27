import { eq } from 'drizzle-orm';
import Link from '@/components/link';
import { notFound } from 'next/navigation';

import { Markdown } from '@/components/account/markdown';
import { ReviewForm } from '@/components/account/review-form';
import { db } from '@/db';
import { post, user } from '@/db/schema';
import { requireRole } from '@/lib/dal';

export default async function ReviewArticle({ params }: PageProps<'/[lang]/dashboard/review/[id]'>) {
  const { id } = await params;
  await requireRole('moderator', `/dashboard/review/${id}`);
  const [row] = await db
    .select({ id: post.id, title: post.title, summary: post.summary, body: post.body, status: post.status, author: user.name })
    .from(post)
    .innerJoin(user, eq(post.authorId, user.id))
    .where(eq(post.id, id));
  if (!row) notFound();

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
      <article>
        <Link href="/dashboard/review" className="text-[14px] text-ink-3 hover:text-accent">
          Back to the queue
        </Link>
        <h1 className="mt-4 text-[clamp(30px,4.4vw,42px)] leading-tight text-ink font-semibold tracking-[-0.02em]">{row.title}</h1>
        <p className="mt-2 text-[15px] text-ink-3">by {row.author}</p>
        {row.summary && <p className="mt-6 text-[19px] leading-relaxed text-ink">{row.summary}</p>}
        <div className="mt-8">
          <Markdown>{row.body}</Markdown>
        </div>
      </article>
      <aside className="lg:sticky lg:top-24 lg:self-start">
        {row.status === 'review' ? (
          <>
            <h2 className="mb-4 text-[18px] text-ink">Your decision</h2>
            <ReviewForm id={row.id} />
            <p className="mt-4 text-[13px] leading-relaxed text-ink-3">
              Before publishing, check every Quran reference against the text and every hadith against its collection and number.
            </p>
          </>
        ) : (
          <p className="text-[15px] text-ink-2">This article isn’t waiting for review.</p>
        )}
      </aside>
    </div>
  );
}
