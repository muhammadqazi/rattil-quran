'use client';

import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { ARTICLE_PROSE } from '@/lib/prose';

export function MarkdownPreview({ text }: { text: string }) {
  return (
    <div className={ARTICLE_PROSE}>
      {text.trim() ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown> : <p className="text-ink-3">Nothing written yet.</p>}
    </div>
  );
}
