import { eq } from 'drizzle-orm';
import { notFound } from 'next/navigation';

import { deleteDraft } from '@/app/actions';
import { ArticleEditor } from '@/components/account/article-editor';
import { db } from '@/db';
import { post } from '@/db/schema';
import { atLeast, requireRole } from '@/lib/dal';
import { STATUS_LABEL } from '@/lib/post-status';

export default async function EditArticle({ params }: PageProps<'/[lang]/dashboard/articles/[id]'>) {
  const { id } = await params;
  const me = await requireRole('author', `/dashboard/articles/${id}`);
  const [row] = await db.select().from(post).where(eq(post.id, id));
  if (!row || (row.authorId !== me.id && !atLeast(me, 'admin'))) notFound();
  const editable = row.status === 'draft' || row.status === 'returned' || atLeast(me, 'admin');

  return (
    <div>
      <p className="text-[14px] text-ink-3">{STATUS_LABEL[row.status]}</p>
      <h1 className="mt-1 text-[clamp(30px,4.4vw,42px)] leading-tight text-ink font-semibold tracking-[-0.02em]">{row.title}</h1>
      <div className="mt-8">
        {editable ? (
          <ArticleEditor draft={row} canSubmit={row.authorId === me.id && row.status !== 'published'} />
        ) : (
          <p className="text-[17px] text-ink-2">This article is with a moderator. You can edit it again if it comes back with changes.</p>
        )}
      </div>
      {row.status !== 'published' && row.authorId === me.id && (
        <form action={deleteDraft} className="mt-10 border-t border-hairline pt-6">
          <input type="hidden" name="id" value={row.id} />
          <button type="submit" className="text-[14px] text-ink-3 underline-offset-4 hover:text-accent hover:underline">
            Delete this draft
          </button>
        </form>
      )}
    </div>
  );
}
