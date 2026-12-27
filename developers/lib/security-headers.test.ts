import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import { PAGE_HEADERS, SECURITY_HEADERS } from './security-headers.ts';

const PUBLIC = path.join(import.meta.dirname, '..', 'public');

test('public/_headers gives the static files the same security headers as the pages', () => {
  const file = readFileSync(path.join(PUBLIC, '_headers'), 'utf8');
  const block = file.split(/\n(?=\S)/).find((b) => b.startsWith('/*\n'));
  assert.ok(block, 'a /* block');
  const lines = block!.split('\n').slice(1).map((l) => l.trim()).filter(Boolean);
  assert.deepEqual(lines, SECURITY_HEADERS.map((h) => `${h.key}: ${h.value}`));
});

test('the pages’ policy', () => {
  const csp = PAGE_HEADERS.find((h) => h.key === 'Content-Security-Policy')!.value;
  for (const part of ["object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", 'frame-src https://challenges.cloudflare.com'])
    assert.ok(csp.includes(part), part);
  assert.ok(!csp.includes('unsafe-eval'), 'no unsafe-eval outside development');
});

test('security.txt (RFC 9116) names its contacts, languages and own address, and has not expired', () => {
  const text = readFileSync(path.join(PUBLIC, '.well-known', 'security.txt'), 'utf8');
  const fields = Object.groupBy(text.trim().split('\n').map((l) => l.split(/: (.*)/s)), ([k]) => k);
  assert.deepEqual(fields.Contact?.map(([, v]) => v), ['mailto:dev@voultrex.com', 'https://ratilquran.com/contact?subject=api']);
  assert.equal(fields['Preferred-Languages']?.[0][1], 'en, ar');
  assert.equal(fields.Canonical?.[0][1], 'https://developers.ratilquran.com/.well-known/security.txt');
  const expires = Date.parse(fields.Expires![0][1]);
  assert.ok(expires > Date.now() && expires - Date.now() < 366 * 86_400_000, 'Expires within a year');
});
