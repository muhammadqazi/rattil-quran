import path from 'node:path';
import type { NextConfig } from 'next';
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';

import { PAGE_HEADERS } from './lib/security-headers';

const nextConfig: NextConfig = {
  // One build ID for every build, so an unchanged page is byte-for-byte the same between deploys.
  generateBuildId: async () => 'rattil-developers',
  poweredByHeader: false,
  // Security headers on everything the Worker answers; the static files get theirs from public/_headers.
  async headers() {
    return [{ source: '/:path*', headers: PAGE_HEADERS }];
  },
  // The Expo app's lockfile sits one level up; this site is its own project.
  turbopack: { root: path.join(__dirname) },
  // The docs are read from content/ while the pages are built (they are all prerendered).
  outputFileTracingIncludes: { '/[lang]/**': ['./content/**/*'] },
  // Every page lives under app/[lang] (lib/i18n.ts). English keeps the plain addresses it has always
  // had (/docs/quickstart is served from /en/docs/quickstart), and /en/... redirects to them; Arabic
  // is under /ar. Config rules rather than a proxy, as on the website (web/next.config.ts).
  async redirects() {
    return [
      { source: '/en', destination: '/', permanent: true },
      // The share image keeps its /en path (each page links to it there): link previews often won't follow a redirect.
      { source: '/en/:path((?!opengraph-image).*)', destination: '/:path', permanent: true },
      { source: '/docs', destination: '/docs/quickstart', permanent: false },
      { source: '/reference', destination: '/reference/nearby', permanent: false },
      { source: '/ar/docs', destination: '/ar/docs/quickstart', permanent: false },
      { source: '/ar/reference', destination: '/ar/reference/nearby', permanent: false },
    ];
  },
  async rewrites() {
    // Any other unprefixed page is English. Real files and static routes (robots.txt, sitemap.xml,
    // the icons and the share image) match before these; Better Auth's /api/ route and Next's own
    // files must not be rewritten.
    return {
      beforeFiles: [],
      afterFiles: [
        { source: '/', destination: '/en' },
        { source: '/:path((?!(?:en|ar)(?:/|$)|api/|_next/).+)', destination: '/en/:path' },
      ],
      fallback: [],
    };
  },
};

export default nextConfig;

// In `next dev`, getCloudflareContext() gets local bindings from wrangler.jsonc (local D1 in .wrangler/).
if (process.env.NODE_ENV === 'development') initOpenNextCloudflareForDev();
