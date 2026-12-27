import type { MetadataRoute } from 'next';

import { LOCALES } from '@/lib/i18n/config';
import { absolute } from '@/lib/site';

/**
 * Crawlers that collect pages to train AI models. They were ~85% of the site's requests and send no
 * readers. Search and answer crawlers that cite and link (Googlebot, Bingbot, OAI-SearchBot,
 * ChatGPT-User, Claude-SearchBot, PerplexityBot) are still welcome. Google-Extended only controls
 * Gemini training; it has no effect on Google Search.
 */
/**
 * Amazonbot answers questions in Alexa and sends no readers, but it was ~250k requests a week, mostly
 * hadith pages and their share images. It may read the Quran pages; the rest stays closed to it.
 */
const LIMITED = ['Amazonbot'];

/**
 * SEO-tool crawlers that collect backlink data to sell and send no readers. BLEXBot (SE Ranking)
 * fetched every verse page in every language every few seconds (~34k a week) from 10-31.
 */
const SEO_TOOLS = ['BLEXBot'];

const AI_TRAINING = ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'CCBot', 'Google-Extended', 'Applebot-Extended', 'Bytespider', 'meta-externalagent', 'cohere-training-data-crawler'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // `?_rsc=` addresses are the data Next.js preloads for in-site navigation, not pages: they
        // were 92% of Googlebot's requests and cost the Worker CPU for nothing. /_data holds the raw
        // files the pages are built from (lib/data.ts).
        // /report?page=… and ?mosque=… are the same form with a field filled in; every Quran page and
        // mosque links to its own, and crawlers fetched ~40k of them a week.
        disallow: ['/dashboard', '/admin', '/api/', '/*?_rsc=', '/*&_rsc=', '/_data/', '/report?', '/*/report?'],
      },
      { userAgent: LIMITED, disallow: ['/hadith', '/*/hadith', '/*opengraph-image', '/report', '/nearby-mosques', '/*/nearby-mosques', '/prayer-times', '/*?'] },
      { userAgent: AI_TRAINING, disallow: '/' },
      { userAgent: SEO_TOOLS, disallow: '/' },
    ],
    sitemap: [absolute('/sitemap.xml'), ...LOCALES.map((l) => absolute(`/sitemap/${l}.xml`))],
  };
}
