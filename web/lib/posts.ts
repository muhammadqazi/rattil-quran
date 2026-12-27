import 'server-only';

import { and, desc, eq } from 'drizzle-orm';

import { db, hasDatabase } from '@/db';
import { post, user } from '@/db/schema';

export type PublicPost = {
  slug: string;
  title: string;
  summary: string;
  body: string;
  author: string;
  publishedAt: Date;
  updatedAt: Date;
};

/**
 * Before the database has been migrated (a first deploy, a fresh checkout) there are simply no
 * articles yet, rather than a failed build.
 */
function noDatabase(err: unknown): never[] {
  console.warn('Articles unavailable:', err instanceof Error ? err.message : err);
  return [];
}

/** Published articles, newest first. */
export async function publishedPosts(): Promise<PublicPost[]> {
  if (!hasDatabase) return [];
  const rows = await db
    .select({ slug: post.slug, title: post.title, summary: post.summary, body: post.body, author: user.name, publishedAt: post.publishedAt, updatedAt: post.updatedAt })
    .from(post)
    .innerJoin(user, eq(post.authorId, user.id))
    .where(eq(post.status, 'published'))
    .orderBy(desc(post.publishedAt))
    .catch(noDatabase);
  return rows.map((r) => ({ ...r, publishedAt: r.publishedAt ?? r.updatedAt }));
}

export async function publishedPost(slug: string): Promise<PublicPost | null> {
  if (!hasDatabase) return null;
  const [r] = await db
    .select({ slug: post.slug, title: post.title, summary: post.summary, body: post.body, author: user.name, publishedAt: post.publishedAt, updatedAt: post.updatedAt })
    .from(post)
    .innerJoin(user, eq(post.authorId, user.id))
    .where(and(eq(post.slug, slug), eq(post.status, 'published')))
    .catch(noDatabase);
  return r ? { ...r, publishedAt: r.publishedAt ?? r.updatedAt } : null;
}

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80) || 'article';

export const readingMinutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).length / 220));
