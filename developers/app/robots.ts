import type { MetadataRoute } from 'next';

import { absolute } from '@/lib/site';

/**
 * Crawlers that collect pages to train AI models (the same list as the website, web/app/robots.ts).
 * Search and answer crawlers that cite and link are still welcome.
 */
const AI_TRAINING = ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'CCBot', 'Google-Extended', 'Applebot-Extended', 'Bytespider', 'meta-externalagent', 'cohere-training-data-crawler'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/dashboard', '/sign-in', '/admin', '/ar/dashboard', '/ar/sign-in', '/api/', '/*?_rsc=', '/*&_rsc='] },
      { userAgent: AI_TRAINING, disallow: '/' },
    ],
    sitemap: absolute('/sitemap.xml'),
  };
}
