import { desc, eq } from 'drizzle-orm';
import Link from '@/components/link';

import { db } from '@/db';
import { post } from '@/db/schema';
import { requireRole } from '@/lib/dal';
import { STATUS_LABEL } from '@/lib/post-status';

export default async function MyArticles({ searchParams }: PageProps<'/[lang]/dashboard/articles'>) {
  const me = await requireRole('author', '/dashboard/articles');
  const { sent } = await searchParams;
  const rows = await db.select().from(post).where(eq(post.authorId, me.id)).orderBy(desc(post.updatedAt));
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[clamp(30px,4.4vw,42px)] leading-tight text-ink font-semibold tracking-[-0.02em]">My articles</h1>
        <Link href="/dashboard/articles/new" className="rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent">
          New article
        </Link>
      </div>
      {sent && <p className="mt-6 rounded-2xl bg-wash px-5 py-3 text-[15px] text-ink">Sent for review. A moderator will check it before it’s published.</p>}
      {rows.length === 0 ? (
        <p className="mt-8 text-[17px] text-ink-2">You haven’t written anything yet.</p>
      ) : (
        <ul className="mt-8 divide-y divide-hairline border-y border-hairline">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-4 py-5">
              <div className="min-w-0">
                {r.status === 'published' ? (
                  <Link href={`/blog/${r.slug}`} className="text-[18px] text-ink hover:text-ink-2">
                    {r.title}
                  </Link>
                ) : (
                  <Link href={`/dashboard/articles/${r.id}`} className="text-[18px] text-ink hover:text-ink-2">
                    {r.title}
                  </Link>
                )}
                <p className="mt-1 text-[14px] text-ink-3">{STATUS_LABEL[r.status]}</p>
              </div>
              {(r.status === 'draft' || r.status === 'returned') && (
                <Link href={`/dashboard/articles/${r.id}`} className="shrink-0 text-[15px] text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
                  Edit
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
