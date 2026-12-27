// The website's Worker: the one OpenNext generates (.open-next/worker.js), with the pages that read the
// same for everyone (the home pages, Quran, juz, hadith) kept in Cloudflare's edge cache for a day, so crawlers and
// readers get them without a render (~0.3 s of CPU each). Workers answer before the zone's cache, so a
// Cache Rule can't do this; the Worker's own Cache API can. Prayer times and the Hijri date change daily
// and are never kept. The key carries the deploy's version, so each deploy starts with fresh copies.
import handler from './.open-next/worker.js';

export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from './.open-next/worker.js';

// The home pages (/, /ar …) and the Quran, juz and hadith pages.
const SAME_FOR_EVERYONE = /^\/(?:[a-z]{2}\/?)?$|^\/(?:[a-z]{2}\/)?(?:quran|juz|hadith)(?:\/|$)/;
// Next.js asks for a page's data (not its HTML) with these headers; those answers are never kept.
const PAGE_DATA = ['rsc', 'next-router-prefetch', 'next-router-state-tree', 'next-action'];
const DAY = 86_400;

const worker = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (
      request.method !== 'GET' ||
      url.search ||
      url.hostname !== 'ratilquran.com' ||
      !SAME_FOR_EVERYONE.test(url.pathname) ||
      PAGE_DATA.some((h) => request.headers.has(h))
    )
      return handler.fetch(request, env, ctx);

    const key = new Request(`${url.origin}${url.pathname}?v=${env.CF_VERSION_METADATA?.id ?? 'dev'}`);
    const kept = await caches.default.match(key);
    if (kept) return kept;

    const response = await handler.fetch(request, env, ctx);
    if (response.status !== 200 || response.headers.has('set-cookie')) return response;
    const copy = new Response(response.clone().body, response);
    copy.headers.set('cache-control', `s-maxage=${DAY}`);
    copy.headers.set('x-edge-copy', 'kept');
    ctx.waitUntil(caches.default.put(key, copy));
    return response;
  },
};

export default worker;
