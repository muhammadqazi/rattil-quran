import { SitePage } from '@/components/shell';
import { Markdown } from '@/components/markdown';
import type { Doc } from '@/lib/content';

/** Terms and privacy: one readable column, no sidebar. */
export function ProsePage({ doc }: { doc: Doc }) {
  return (
    <SitePage>
      <main id="main" className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20 pt-[clamp(40px,6vw,72px)] sm:px-8">
        <div className="page-title">
          <h1>{doc.title}</h1>
        </div>
        <p className="lead">{doc.description}</p>
        <Markdown>{doc.body}</Markdown>
      </main>
    </SitePage>
  );
}
