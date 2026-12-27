import { LOCALES } from '@/lib/i18n/config';
import { absolute } from '@/lib/site';

/** /sitemap.xml (a rewrite): the index of the per-language sitemaps that app/sitemap.ts builds. */
export function GET() {
  const entries = LOCALES.map((l) => `  <sitemap><loc>${absolute(`/sitemap/${l}.xml`)}</loc></sitemap>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>\n`, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
