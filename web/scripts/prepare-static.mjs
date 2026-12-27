// Runs before `next dev` and `next build` (package.json predev/prebuild).
//
// 1. MapLibre's web worker. MapLibre 6 starts its worker from a file next to its own module
//    (import.meta.url), which Turbopack doesn't output, so the file is copied into public/ and
//    components/map/maplibre.ts points MapLibre at it (setWorkerUrl). The copy is not committed.
// 2. public/_headers must send the same security headers as lib/security-headers.ts, which
//    next.config.ts sends on pages: static files on Cloudflare only get what _headers says.
import { copyFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const require = createRequire(path.join(root, 'package.json'));

const worker = path.join(path.dirname(require.resolve('maplibre-gl/package.json')), 'dist/maplibre-gl-worker.mjs');
copyFileSync(worker, path.join(root, 'public/maplibre-gl-worker.mjs'));

// The header list is TypeScript; read its key/value pairs rather than importing it.
const source = readFileSync(path.join(root, 'lib/security-headers.ts'), 'utf8');
const block = source.slice(source.indexOf('export const SECURITY_HEADERS'), source.indexOf('export const PAGE_HEADERS'));
const lists = Object.fromEntries(
  [...source.matchAll(/const (\w+) = \[([\s\S]*?)\]\.join\('(.*?)'\);/g)].map(([, name, body, sep]) => [
    name,
    [...body.matchAll(/'([^']*)'/g)].map((m) => m[1]).join(sep),
  ]),
);
const wanted = [...block.matchAll(/\{ key: '([^']+)', value: (?:'([^']*)'|(\w+)) \}/g)].map(([, key, value, ref]) => `${key}: ${value ?? lists[ref]}`);
const headers = readFileSync(path.join(root, 'public/_headers'), 'utf8');
const all = headers.split(/\n\s*\n/).find((b) => /^\/\*$/m.test(b)) ?? '';
const missing = wanted.filter((line) => !all.split('\n').some((l) => l.trim() === line));
if (!wanted.length || missing.length) {
  console.error('public/_headers is out of step with lib/security-headers.ts. Missing in its /* block:\n  ' + missing.join('\n  '));
  process.exit(1);
}
