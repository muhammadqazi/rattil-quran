import Link from 'next/link';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { CodeBlock } from './code';

// Letters of any script, so a heading without {#anchor} never gets an empty id. The Arabic pages set
// every anchor by hand, the same as the English page's, so a link like /docs/errors#unauthorized works in both.
const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');

const textOf = (node: React.ReactNode): string =>
  typeof node === 'string' || typeof node === 'number'
    ? String(node)
    : Array.isArray(node)
      ? node.map(textOf).join('')
      : node && typeof node === 'object' && 'props' in node
        ? textOf((node.props as { children?: React.ReactNode }).children)
        : '';

/** A heading's anchor: `## Title {#anchor}` sets it, otherwise it comes from the text. */
function heading(children: React.ReactNode): { id: string; children: React.ReactNode } {
  const parts = Array.isArray(children) ? [...children] : [children];
  const last = parts[parts.length - 1];
  const m = typeof last === 'string' ? last.match(/^(.*?)\s*\{#([a-z0-9-]+)\}$/) : null;
  if (m) {
    parts[parts.length - 1] = m[1];
    return { id: m[2], children: parts };
  }
  return { id: slugify(textOf(children)), children };
}

const components: Components = {
  h2: ({ children }) => {
    const h = heading(children);
    return <h2 id={h.id}>{h.children}</h2>;
  },
  h3: ({ children }) => {
    const h = heading(children);
    return <h3 id={h.id}>{h.children}</h3>;
  },
  // Code inside the text (names, paths, headers) reads left to right on Arabic pages too.
  code: ({ children }) => <code dir="ltr">{children}</code>,
  a: ({ href = '', children }) =>
    href.startsWith('/') ? <Link href={href}>{children}</Link> : <a href={href}>{children}</a>,
  // Fenced code: ```lang title
  pre: ({ node }) => {
    const code = node?.children[0];
    if (!code || code.type !== 'element' || code.tagName !== 'code') return null;
    const cls = (code.properties.className as string[] | undefined)?.find((c) => c.startsWith('language-'));
    const text = code.children.map((c) => (c.type === 'text' ? c.value : '')).join('').replace(/\n$/, '');
    const title = typeof code.data === 'object' && code.data && 'meta' in code.data ? String(code.data.meta ?? '') : '';
    return <CodeBlock code={text} lang={cls?.slice(9)} title={title || undefined} />;
  },
  table: ({ children }) => (
    <div className="table-wrap">
      <table>{children}</table>
    </div>
  ),
};

export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
