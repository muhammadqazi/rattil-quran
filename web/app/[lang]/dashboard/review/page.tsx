import { desc, eq } from 'drizzle-orm';
import Link from '@/components/link';

import { unpublishPost } from '@/app/actions';
import { db } from '@/db';
import { post, user } from '@/db/schema';
import { requireRole } from '@/lib/dal';

export default async function ReviewQueue({ searchParams }: PageProps<'/[lang]/dashboard/review'>) {
  await requireRole('moderator', '/dashboard/review');
  const { published, returned } = await searchParams;
  const waiting = await db
    .select({ id: post.id, title: post.title, author: user.name, updatedAt: post.updatedAt })
    .from(post)
    .innerJoin(user, eq(post.authorId, user.id))
    .where(eq(post.status, 'review'))
    .orderBy(post.updatedAt);
  const live = await db
    .select({ id: post.id, title: post.title, slug: post.slug })
    .from(post)
    .where(eq(post.status, 'published'))
    .orderBy(desc(post.publishedAt))
    .limit(20);

  return (
    <div>
      <h1 className="text-[clamp(30px,4.4vw,42px)] leading-tight text-ink font-semibold tracking-[-0.02em]">Review</h1>
      {published && <p className="mt-6 rounded-2xl bg-wash px-5 py-3 text-[15px] text-ink">Published. It’s live on the articles page.</p>}
      {returned && <p className="mt-6 rounded-2xl bg-wash px-5 py-3 text-[15px] text-ink">Returned to the author with your note.</p>}

      <h2 className="mt-10 text-[20px] text-ink">Waiting for review</h2>
      {waiting.length === 0 ? (
        <p className="mt-3 text-[16px] text-ink-2">Nothing waiting. Well done.</p>
      ) : (
        <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
          {waiting.map((w) => (
            <li key={w.id}>
              <Link href={`/dashboard/review/${w.id}`} className="flex items-center justify-between gap-4 py-5 hover:text-accent">
                <span className="text-[18px] text-ink">{w.title}</span>
                <span className="shrink-0 text-[14px] text-ink-3">by {w.author}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-14 text-[20px] text-ink">Published</h2>
      <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
        {live.map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-4 py-4">
            <Link href={`/blog/${l.slug}`} className="text-[17px] text-ink hover:text-ink-2">
              {l.title}
            </Link>
            <form action={unpublishPost}>
              <input type="hidden" name="id" value={l.id} />
              <button type="submit" className="text-[14px] text-ink-3 underline-offset-4 hover:text-accent hover:underline">
                Take down
              </button>
            </form>
          </li>
        ))}
      </ul>
    </div>
  );
}
