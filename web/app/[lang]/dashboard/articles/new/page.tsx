import { ArticleEditor } from '@/components/account/article-editor';
import { requireRole } from '@/lib/dal';

export default async function NewArticle() {
  await requireRole('author', '/dashboard/articles/new');
  return (
    <div>
      <h1 className="text-[clamp(30px,4.4vw,42px)] leading-tight text-ink font-semibold tracking-[-0.02em]">New article</h1>
      <div className="mt-8">
        <ArticleEditor draft={{ title: '', summary: '', body: '' }} />
      </div>
    </div>
  );
}
