import type { MetadataRoute } from 'next';

import { localize } from '@/lib/i18n';
import { DOCS_NAV, REFERENCE_NAV, absolute } from '@/lib/site';

/** Every public page in English and in Arabic, each listing the other as its alternate. */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['/', ...DOCS_NAV.map((p) => p.href), ...REFERENCE_NAV.map((p) => p.href), '/terms', '/privacy'];
  return pages.flatMap((path) => {
    const priority = path === '/' ? 1 : path === '/docs/quickstart' ? 0.9 : 0.7;
    const languages = { en: absolute(path), ar: absolute(localize('ar', path)) };
    return [
      { url: languages.en, changeFrequency: 'monthly' as const, priority, alternates: { languages } },
      { url: languages.ar, changeFrequency: 'monthly' as const, priority, alternates: { languages } },
    ];
  });
}
