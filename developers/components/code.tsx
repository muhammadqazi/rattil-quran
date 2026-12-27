import { highlight, type LanguageName } from 'sugar-high';

import { CopyButton } from './copy-button';

/** sugar-high's names for the fences used in content/. */
const LANGS: Record<string, LanguageName> = {
  js: 'javascript',
  javascript: 'javascript',
  ts: 'typescript',
  typescript: 'typescript',
  json: 'json',
  sh: 'shell',
  bash: 'shell',
  shell: 'shell',
  http: 'plaintext',
  py: 'python',
  python: 'python',
  text: 'plaintext',
};

/** Highlighted HTML, on the server only (the highlighter never reaches the browser). */
export function highlightHtml(code: string, lang = 'text'): string {
  return highlight(code, { lang: LANGS[lang] ?? 'plaintext' });
}

/** A dark code block with its language and a copy button. The code itself is always left to right. */
export function CodeBlock({ code, lang = 'text', title }: { code: string; lang?: string; title?: string }) {
  const label = title ?? (lang === 'text' ? '' : lang === 'sh' || lang === 'bash' ? 'shell' : lang);
  return (
    <div className="code">
      <div className="code-head">
        <span className="t">{label}</span>
        <CopyButton text={code} what={title} />
      </div>
      <pre dir="ltr" tabIndex={0}>
        <code dangerouslySetInnerHTML={{ __html: highlightHtml(code, lang) }} />
      </pre>
    </div>
  );
}
