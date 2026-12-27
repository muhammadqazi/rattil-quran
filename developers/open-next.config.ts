import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

/**
 * Pages built at deploy time (home, docs, reference, terms, privacy) are served from the Worker's static
 * assets: the docs are read from content/ while building, and a Worker has no disk to read them from later.
 * That cache is read-only, so writes are dropped (as on the website, web/open-next.config.ts).
 */
const readOnlyCache = {
  name: staticAssetsIncrementalCache.name,
  get: staticAssetsIncrementalCache.get.bind(staticAssetsIncrementalCache),
  set: async () => {},
  delete: async () => {},
};

export default defineCloudflareConfig({ incrementalCache: () => readOnlyCache });
