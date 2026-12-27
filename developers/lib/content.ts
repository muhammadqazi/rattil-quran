import 'server-only';

import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

import type { Locale } from './i18n';

/**
 * Plain Markdown files in content/, each starting with a small header:
 *   ---
 *   title: Quickstart
 *   description: One sentence for search results and link previews.
 *   ---
 * Read while the pages are built; every page that uses them is prerendered.
 * The Arabic copies are in content/ar/, with the same names (and the same heading anchors).
 */
export type Doc = { slug: string; title: string; description: string; body: string };

const ROOT = path.join(process.cwd(), 'content');

export async function readDoc(lang: Locale, file: string): Promise<Doc | null> {
  let raw: string;
  try {
    raw = await readFile(path.join(ROOT, lang === 'en' ? '' : lang, `${file}.md`), 'utf8');
  } catch {
    return null;
  }
  const match = raw.match(/^---\n([\s\S]*?)\n---\n/);
  const meta: Record<string, string> = {};
  for (const line of (match?.[1] ?? '').split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { slug: path.basename(file), title: meta.title ?? file, description: meta.description ?? '', body: match ? raw.slice(match[0].length) : raw };
}

/** The docs pages, named after the English files (each has an Arabic copy). */
export async function docSlugs(): Promise<string[]> {
  const files = await readdir(path.join(ROOT, 'docs'));
  return files.filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
}
