'use server';

import { randomUUID } from 'node:crypto';

import { and, eq, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/db';
import { ROLES, bookmark, post, user, type Role } from '@/db/schema';
import { atLeast, requireRole, requireUser } from '@/lib/dal';
import { slugify } from '@/lib/posts';

export type FormState = { error?: string; ok?: string } | undefined;

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

async function uniqueSlug(title: string, id?: string) {
  const base = slugify(title);
  for (let i = 0; ; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    const [clash] = await db
      .select({ id: post.id })
      .from(post)
      .where(id ? and(eq(post.slug, slug), ne(post.id, id)) : eq(post.slug, slug));
    if (!clash) return slug;
  }
}

/** Save an article. Authors edit their own drafts; moderators can edit anything waiting for review. */
export async function savePost(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireRole('author');
  const id = text(form, 'id');
  const title = text(form, 'title');
  const summary = text(form, 'summary');
  const body = text(form, 'body');
  const intent = text(form, 'intent'); // 'save' | 'submit'
  if (title.length < 4) return { error: 'Give the article a title of at least 4 characters.' };
  if (intent === 'submit' && body.length < 200) return { error: 'An article needs at least a few paragraphs before review.' };

  if (id) {
    const [existing] = await db.select().from(post).where(eq(post.id, id));
    if (!existing) return { error: 'That article no longer exists.' };
    const own = existing.authorId === me.id && (existing.status === 'draft' || existing.status === 'returned');
    const reviewing = atLeast(me, 'moderator') && existing.status === 'review';
    if (!own && !reviewing && !atLeast(me, 'admin')) return { error: 'You can’t edit this article now.' };
    await db
      .update(post)
      .set({
        title,
        summary,
        body,
        slug: existing.status === 'published' ? existing.slug : await uniqueSlug(title, id),
        ...(intent === 'submit' && existing.authorId === me.id ? { status: 'review' as const, reviewNote: null } : {}),
      })
      .where(eq(post.id, id));
    if (existing.status === 'published') {
      revalidatePath('/blog', 'layout');
    }
    if (intent === 'submit') redirect('/dashboard/articles?sent=1');
    return { ok: 'Saved.' };
  }

  const newId = randomUUID();
  await db.insert(post).values({
    id: newId,
    slug: await uniqueSlug(title),
    title,
    summary,
    body,
    authorId: me.id,
    status: intent === 'submit' ? 'review' : 'draft',
  });
  redirect(intent === 'submit' ? '/dashboard/articles?sent=1' : `/dashboard/articles/${newId}`);
}

/** A moderator publishes an article, or returns it to the author with a note. */
export async function reviewPost(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireRole('moderator');
  const id = text(form, 'id');
  const decision = text(form, 'decision');
  const note = text(form, 'note');
  const [existing] = await db.select().from(post).where(eq(post.id, id));
  if (!existing || existing.status !== 'review') return { error: 'This article is no longer waiting for review.' };
  if (existing.authorId === me.id && !atLeast(me, 'admin')) return { error: 'Another moderator needs to review your own article.' };

  if (decision === 'publish') {
    await db.update(post).set({ status: 'published', reviewerId: me.id, reviewNote: null, publishedAt: new Date() }).where(eq(post.id, id));
    revalidatePath('/blog', 'layout');
    redirect('/dashboard/review?published=1');
  }
  if (note.length < 5) return { error: 'Tell the author what to change before returning it.' };
  await db.update(post).set({ status: 'returned', reviewerId: me.id, reviewNote: note }).where(eq(post.id, id));
  redirect('/dashboard/review?returned=1');
}

/** Take a published article down (back to the author as returned). Moderators only. */
export async function unpublishPost(form: FormData) {
  const me = await requireRole('moderator');
  const id = text(form, 'id');
  const [existing] = await db.select().from(post).where(eq(post.id, id));
  if (!existing || existing.status !== 'published') return;
  await db.update(post).set({ status: 'returned', reviewerId: me.id, reviewNote: 'Taken down for another look.' }).where(eq(post.id, id));
  revalidatePath('/blog', 'layout');
}

export async function deleteDraft(form: FormData) {
  const me = await requireRole('author');
  const id = text(form, 'id');
  await db.delete(post).where(and(eq(post.id, id), eq(post.authorId, me.id), ne(post.status, 'published')));
  redirect('/dashboard/articles');
}

/** Admins give people a role. An admin can't remove their own admin role by accident. */
export async function setRole(form: FormData) {
  const me = await requireRole('admin');
  const id = text(form, 'id');
  const role = text(form, 'role') as Role;
  if (!ROLES.includes(role) || id === me.id) return;
  await db.update(user).set({ role }).where(eq(user.id, id));
}

export async function toggleBookmark(surah: number, ayah: number) {
  const me = await requireUser();
  const [existing] = await db
    .select({ id: bookmark.id })
    .from(bookmark)
    .where(and(eq(bookmark.userId, me.id), eq(bookmark.surah, surah), eq(bookmark.ayah, ayah)));
  if (existing) await db.delete(bookmark).where(eq(bookmark.id, existing.id));
  else await db.insert(bookmark).values({ id: randomUUID(), userId: me.id, surah, ayah });
  return !existing;
}
