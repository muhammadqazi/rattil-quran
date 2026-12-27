import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

/**
 * Pages built at deploy time are served from the Worker's static assets; the rest render on request.
 * That cache is read-only, and Next tries to store every page it renders on request, so the stock
 * cache logged an error for each one (flooding the logs and the observability quota). Writes are
 * simply not kept.
 */
const readOnlyCache = {
  name: staticAssetsIncrementalCache.name,
  get: staticAssetsIncrementalCache.get.bind(staticAssetsIncrementalCache),
  set: async () => {},
  delete: async () => {},
};

export default defineCloudflareConfig({ incrementalCache: () => readOnlyCache });
