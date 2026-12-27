import 'server-only';

import { readFileSync } from 'node:fs';

import { getCloudflareContext } from '@opennextjs/cloudflare';

/**
 * The site's data files (data/ and assets/fonts), by their path in the project. Under Node (next dev,
 * next build) they're read from disk. Cloudflare Workers have no disk: the deploy copies the files
 * into the Worker's static assets under /_data (scripts/deploy-cloudflare.sh) and they're fetched
 * from there through the ASSETS binding.
 *
 * The disk read is synchronous on purpose: Next prerenders a page at build time only if its data
 * is there without waiting on I/O, and an fs/promises read counts as uncached runtime data.
 */
const onWorkers = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

async function load(path: string): Promise<Response> {
  const { env } = getCloudflareContext();
  const assets = (env as unknown as { ASSETS: { fetch(url: string): Promise<Response> } }).ASSETS;
  const res = await assets.fetch(`https://assets.local/_data/${path}`);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res;
}

export async function readJson<T>(path: string): Promise<T> {
  if (onWorkers) return (await load(path)).json() as Promise<T>;
  return JSON.parse(readFileSync(`${process.cwd()}/${path}`, 'utf8')) as T;
}

/** A data file and its size in bytes, for caches that are limited by size (memoBytes). */
export async function readJsonSized<T>(path: string): Promise<{ value: T; size: number }> {
  const text = onWorkers ? await (await load(path)).text() : readFileSync(`${process.cwd()}/${path}`, 'utf8');
  return { value: JSON.parse(text) as T, size: text.length };
}

export async function readBytes(path: string): Promise<ArrayBuffer> {
  if (onWorkers) return (await load(path)).arrayBuffer();
  const file = readFileSync(`${process.cwd()}/${path}`);
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
}

/**
 * Remembers the last `max` results of an async loader (a Worker has 128 MB, so not every book of
 * every collection). Only finished results are kept: a Worker serves many requests at once, and a
 * load still in flight belongs to the request that started it. Handing that promise to another
 * request made Cloudflare refuse the I/O ("Cannot perform I/O on behalf of a different request")
 * or left the second request waiting forever, so two requests that miss together each load.
 */
export function memo<T>(max: number, loader: (key: string) => Promise<T>) {
  const kept = new Map<string, T>();
  return async (key: string): Promise<T> => {
    if (kept.has(key)) {
      const value = kept.get(key)!;
      kept.delete(key);
      kept.set(key, value);
      return value;
    }
    const value = await loader(key);
    if (kept.size >= max) kept.delete(kept.keys().next().value!);
    kept.set(key, value);
    return value;
  };
}

/**
 * Like memo, but limited by the size of what it keeps rather than how many: files differ a lot
 * (one Tirmidhi book is 1.9 MB, most are under 100 KB), and twelve big ones parsed at once ran the
 * Worker out of memory ("Worker exceeded memory limit", 2026-11-18). The oldest results go first
 * until the rest fit in `maxSize`; a single file larger than that is still kept, on its own.
 */
export function memoBytes<T>(maxSize: number, loader: (key: string) => Promise<{ value: T; size: number }>) {
  const kept = new Map<string, { value: T; size: number }>();
  let total = 0;
  return async (key: string): Promise<T> => {
    const hit = kept.get(key);
    if (hit) {
      kept.delete(key);
      kept.set(key, hit);
      return hit.value;
    }
    const entry = await loader(key);
    if (kept.has(key)) total -= kept.get(key)!.size; // another request loaded it meanwhile
    kept.delete(key);
    while (kept.size > 0 && total + entry.size > maxSize) {
      const [oldest, old] = kept.entries().next().value!;
      kept.delete(oldest);
      total -= old.size;
    }
    kept.set(key, entry);
    total += entry.size;
    return entry.value;
  };
}
