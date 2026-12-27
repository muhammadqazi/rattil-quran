import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { ARTICLE_PROSE } from '@/lib/prose';

/** Article text: Markdown without raw HTML, so nothing an author writes can inject markup. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className={ARTICLE_PROSE}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
