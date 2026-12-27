import type { D1Migration } from 'cloudflare:test';

// Test-only bindings from vitest.config.ts.
declare global {
  namespace Cloudflare {
    interface Env {
      MOSQUES_SQL: D1Migration[];
      DEVELOPERS_SQL: D1Migration[];
    }
  }
}
