import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { alternates, langOf, localize, stripLang, switchPath } from './i18n.ts';

test('paths in each language', () => {
  assert.equal(localize('en', '/docs/errors'), '/docs/errors');
  assert.equal(localize('ar', '/docs/errors#rate-limited'), '/ar/docs/errors#rate-limited');
  assert.equal(localize('ar', '/'), '/ar');
  assert.equal(localize('ar', 'https://ratilquran.com'), 'https://ratilquran.com');
  assert.equal(stripLang('/en/docs/quickstart'), '/docs/quickstart');
  assert.equal(stripLang('/ar'), '/');
  assert.equal(stripLang('/arabic'), '/arabic');
  assert.equal(langOf('/ar/dashboard'), 'ar');
  assert.equal(langOf('/archive'), 'en');
  assert.equal(switchPath('/dashboard', 'ar'), '/ar/dashboard');
  assert.equal(switchPath('/ar/reference/nearby', 'en'), '/reference/nearby');
  assert.equal(switchPath('/ar', 'en'), '/');
  assert.deepEqual(alternates('ar', '/terms'), { canonical: '/ar/terms', languages: { en: '/terms', ar: '/ar/terms', 'x-default': '/terms' } });
});

// The Arabic pages in content/ar/ mirror the English ones: same files, the same heading anchors
// (the API links to /docs/errors#<slug>), and the same code blocks.
const ROOT = path.join(import.meta.dirname, '..', 'content');
const files = ['terms', 'privacy', ...readdirSync(path.join(ROOT, 'docs')).map((f) => `docs/${f.replace(/\.md$/, '')}`)];
const read = (lang: string, file: string) => readFileSync(path.join(ROOT, lang === 'en' ? '' : lang, `${file}.md`), 'utf8');

/** Heading anchors as components/markdown.tsx makes them. */
const anchors = (md: string) =>
  [...md.replace(/```[\s\S]*?```/g, '').matchAll(/^#{2,3} (.*)$/gm)].map(([, h]) => {
    const set = h.match(/\{#([a-z0-9-]+)\}\s*$/);
    return set ? set[1] : h.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-');
  });
const fences = (md: string) => md.match(/```[\s\S]*?```/g) ?? [];

for (const file of files) {
  test(`content/ar/${file}.md matches the English page`, () => {
    const en = read('en', file);
    const ar = read('ar', file);
    assert.deepEqual(anchors(ar), anchors(en));
    assert.deepEqual(fences(ar), fences(en));
    // Every Arabic heading sets its anchor, so none comes from Arabic text.
    for (const h of ar.replace(/```[\s\S]*?```/g, '').match(/^#{2,3} .*$/gm) ?? []) assert.match(h, /\{#[a-z0-9-]+\}$/, h);
  });
}

test('the error anchors the API links to', () => {
  const ids = anchors(read('ar', 'docs/errors'));
  for (const id of ['bad-request', 'unauthorized', 'not-found', 'method-not-allowed', 'rate-limited', 'server-error']) assert.ok(ids.includes(id), id);
});
