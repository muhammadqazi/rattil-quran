import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

// Tests run in the Workers runtime against local copies of both databases (test/sql/), applied in
// test/setup.ts.
export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: './wrangler.jsonc' },
      // Never reach Cloudflare from a test (EMAIL is remote in wrangler.jsonc); the guard tests pass their own EMAIL.
      remoteBindings: false,
      miniflare: {
        bindings: {
          MOSQUES_SQL: await readD1Migrations(new URL('./test/sql/mosques', import.meta.url).pathname),
          DEVELOPERS_SQL: await readD1Migrations(new URL('./test/sql/developers', import.meta.url).pathname),
        },
      },
    })),
  ],
  test: { setupFiles: ['./test/setup.ts'] },
});
