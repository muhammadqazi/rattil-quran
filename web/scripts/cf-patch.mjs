// Patches the OpenNext Cloudflare bundle after `opennextjs-cloudflare build`.
//
// 1. Manifests loaded once. OpenNext inlines Next's manifests into the Worker and replaces Next's
//    loadManifest with one that returns a fresh object literal on every call, ignoring Next's cache.
//    With ~10,800 prerendered pages the prerender manifest is 14 MB, so every request (even
//    robots.txt) spent ~650 ms of CPU rebuilding it. Each manifest is now kept after its first load,
//    as Next's own loadManifest does when shouldCache is true.
//
// 2. CacheSignal timers. With cacheComponents, Next tracks pending module loads with a CacheSignal
//    that schedules a setImmediate/setTimeout and cancels it on the next read. The signal outlives
//    the request, so a later request cancels a timer an earlier one set, and Workers refuse that
//    ("Cannot perform I/O on behalf of a different request"): the render throws, and the page is
//    sent as an empty 200 or hangs until Cloudflare cancels it. Cancelling a timer that belongs to
//    another request is only tidying up (its callback checks for pending reads before doing
//    anything), so that one failure is ignored.
//
// 3. No timer when nobody waits. The shared signal in (2) is Next's process-wide module-loading
//    signal: requests subscribe to it but never wait on it directly, so its timer only ever runs a
//    callback with no listeners. Its timers, bound to whichever request set them, then fired or were
//    cleared inside other requests ("AsyncLocalStorage bound function outside of the request",
//    hangs). A signal with no listeners now schedules nothing; one that has listeners (a request's
//    own) works as before, and cacheReady()/inputReady() still schedule when they add one.
import { readFileSync, writeFileSync } from 'node:fs';

const file = '.open-next/server-functions/default/handler.mjs';
let code = readFileSync(file, 'utf8');

if (!code.includes('__loadManifestOnce')) {
  const head = /function loadManifest\((\w+),shouldCache=!0,cache=sharedCache,skipParse=!1,handleMissing\)\{/;
  const match = code.match(head);
  if (!match) throw new Error(`cf-patch: loadManifest not found in ${file}; check the OpenNext version`);
  code = code.replace(
    head,
    `const __manifests=new Map();` +
      `function loadManifest(p,shouldCache=!0,...rest){` +
      `if(!shouldCache)return __loadManifestOnce(p,shouldCache,...rest);` +
      `if(!__manifests.has(p))__manifests.set(p,__loadManifestOnce(p,shouldCache,...rest));` +
      `return __manifests.get(p)}` +
      `function __loadManifestOnce(${match[1]},shouldCache=!0,cache=sharedCache,skipParse=!1,handleMissing){`,
  );
  console.log('cf-patch: manifests are now loaded once per Worker');
}

const cleanup = 'this.pendingTimeoutCleanup()';
const safe = '(()=>{try{this.pendingTimeoutCleanup()}catch{}})()';
if (!code.includes(safe)) {
  const calls = code.split(cleanup).length - 1;
  if (calls === 0) throw new Error(`cf-patch: CacheSignal cleanup not found in ${file}; check the Next.js version`);
  code = code.replaceAll(cleanup, safe);
  console.log(`cf-patch: ${calls} CacheSignal timer cancellations tolerate another request's timer`);
}

const quiet = 'noMorePendingCaches(){if(this.listeners.length===0&&this.earlyListeners.length===0)return;';
if (!code.includes(quiet)) {
  const methods = code.split('noMorePendingCaches(){').length - 1;
  if (methods === 0) throw new Error(`cf-patch: CacheSignal.noMorePendingCaches not found in ${file}; check the Next.js version`);
  code = code.replaceAll('noMorePendingCaches(){', quiet);
  console.log(`cf-patch: ${methods} CacheSignal copies schedule nothing when nobody waits`);
}

writeFileSync(file, code);
