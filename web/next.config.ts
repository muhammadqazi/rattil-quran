import path from "node:path";
import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

import surahData from "./data/surahs.json";
import { ENGLISH_ONLY, LOCALES } from "./lib/i18n/config";
import { PAGE_HEADERS } from "./lib/security-headers";

const nextConfig: NextConfig = {
  /* config options here */
  // Cache Components is off: it relies on Node's timer behaviour, and on Cloudflare Workers its
  // process-wide timers ran across requests ("Next.js cannot guarantee that Cache Components will
  // run as expected due to the current runtime's implementation of setTimeout()"), so pages failed
  // or hung under crawler load. Pages are prerendered (generateStaticParams) or rendered per request.
  // One build ID for every build, so a page whose content didn't change is byte-for-byte the same
  // and a Cloudflare deploy uploads only the pages that did (instead of all ~10,800 each time).
  generateBuildId: async () => 'rattil',
  reactCompiler: true,
  poweredByHeader: false,
  // next dev prints every Server Action call with its arguments; Nearby mosques' argument is the
  // point searched, which we promise never to log, so not even on a developer's terminal.
  logging: { serverFunctions: false },
  // forbidden() for pages that need a role (writers, moderators, admins).
  // Server Actions take up to 9 MB: "Add a mosque" may carry a photo of up to 8 MB.
  experimental: { authInterrupts: true, serverActions: { bodySizeLimit: '9mb' } },
  // Most single-hadith pages render on their first visit, reading the book files from data/hadith.
  outputFileTracingIncludes: { '/[lang]/hadith/**': ['./data/hadith/**/*'], '/[lang]/quran/**': ['./data/trans/*'] },
  // Security headers and the Content-Security-Policy on everything the Worker answers. Static files
  // are served by Cloudflare without the Worker and get theirs from public/_headers.
  async headers() {
    return [{ source: '/:path*', headers: PAGE_HEADERS }];
  },
  // Every page lives under app/[lang]. English keeps the plain URLs (/quran is served from /en/quran),
  // /en/... redirects to the plain URL, and English-only sections drop a language prefix. These are
  // config rules rather than a proxy: on Cloudflare a Node.js proxy ran on every request.
  // Numbered links (/quran/18, /quran/18/10) are permanent redirects to the named pages.
  async redirects() {
    const langs = `:lang(${LOCALES.filter((l) => l !== 'en').join('|')})`;
    const englishOnly = ENGLISH_ONLY.map((p) => p.slice(1)).join('|');
    return [
      // One address for the site: www goes to the plain domain.
      { source: '/:path*', has: [{ type: 'host', value: 'www.ratilquran.com' }], destination: 'https://ratilquran.com/:path*', permanent: true },
      { source: '/en', destination: '/', permanent: true },
      // Share images keep their /en path: link previews often won't follow a redirect.
      { source: '/en/:path((?!(?:.*/)?(?:opengraph|twitter)-image).*)', destination: '/:path', permanent: true },
      { source: `/${langs}/:section(${englishOnly})/:rest*`, destination: '/:section/:rest*', permanent: true },
      ...surahData.surahs.flatMap((s) => [
        { source: `/quran/${s.n}`, destination: `/quran/${s.slug}`, permanent: true },
        { source: `/quran/${s.n}/:ayah`, destination: `/quran/${s.slug}/:ayah`, permanent: true },
        { source: `/${langs}/quran/${s.n}`, destination: `/:lang/quran/${s.slug}`, permanent: true },
        { source: `/${langs}/quran/${s.n}/:ayah`, destination: `/:lang/quran/${s.slug}/:ayah`, permanent: true },
      ]),
      // A second chain stored after its hadith (402.2) has no page of its own: its hadith's page.
      { source: '/hadith/:collection/:n(\\d+)\\.:part(\\d+)', destination: '/hadith/:collection/:n', permanent: true },
      { source: `/${langs}/hadith/:collection/:n(\\d+)\\.:part(\\d+)`, destination: '/:lang/hadith/:collection/:n', permanent: true },
    ];
  },
  async rewrites() {
    // Both store listings link to the old static site's /privacy.html; keep those URLs answering.
    const fixed = [
      { source: '/privacy.html', destination: '/en/privacy' },
      { source: '/index.html', destination: '/en' },
      // The index of the per-language sitemaps, where search engines look first.
      { source: '/sitemap.xml', destination: '/sitemap-index.xml' },
    ];
    // Any other unprefixed page is English. Not the API, Next's own files or the sitemaps (both
    // dynamic routes); real files and static routes were matched before these rules run.
    const english = [
      { source: '/', destination: '/en' },
      {
        // Files that don't exist (any path with a dot) land here too and get the English 404 page.
        source: `/:path((?!(?:${LOCALES.join('|')})(?:/|$)|api/|_next/|sitemap/).+)`,
        destination: '/en/:path',
      },
    ];
    // After the filesystem (so app/sitemap and public files win) and before app/[lang] would take "quran" as a language.
    return { beforeFiles: fixed, afterFiles: english, fallback: [] };
  },
  turbopack: {
    // The Expo app's lockfile sits one level up; this site is its own project.
    root: path.join(__dirname),
    rules: {
      // Tailwind compiles the one global stylesheet. Matching "*.css" also caught CSS modules and
      // emitted them as plain CSS, so every module class came back undefined.
      "globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// The forms (app/form-actions.ts) read Cloudflare bindings (D1, R2, rate limit, email). In next dev
// these are local stand-ins kept in .wrangler/state, the same place `wrangler d1 execute --local`
// uses; remote bindings stay off so development never touches the live database or sends email.
if (process.env.NODE_ENV === 'development') initOpenNextCloudflareForDev({ remoteBindings: false });

export default nextConfig;
