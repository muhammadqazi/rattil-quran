import type { Metadata } from 'next';

import { NearbyMosques, type CityOption } from '@/components/nearby/nearby-mosques';
import { LANGUAGES } from '@/lib/i18n/config';
import { getI18n, pageMeta } from '@/lib/i18n/server';
import { CITIES } from '@/lib/prayer';
import { JsonLd, breadcrumbs } from '@/lib/seo';
import { absolute } from '@/lib/site';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return pageMeta({ lang, path: '/nearby-mosques', title: t.nearby.metaTitle, description: t.nearby.metaDescription });
}

/**
 * Nearby mosques, in every language. The page itself is static; the search runs in the browser
 * through a Server Action (app/nearby-actions.ts) that asks our API over a service binding.
 */
export default async function NearbyMosquesPage() {
  const { lang, t, href } = await getI18n();
  const place = t.place as Record<string, string>;
  const regions = new Intl.DisplayNames([LANGUAGES[lang].tag], { type: 'region' });
  // The prayer-times cities, with their coordinates, so choosing one needs no geocoding.
  const cities: CityOption[] = CITIES.map((c) => ({
    slug: c.slug,
    name: place[c.name] ?? c.name,
    country: regions.of(c.country) ?? c.countryName,
    lat: c.lat,
    lng: c.lng,
  }));
  return (
    <div className="mx-auto max-w-[1248px] px-5 pb-10 pt-14 sm:px-6 sm:pt-16">
      <JsonLd
        data={[
          breadcrumbs([{ name: t.nearby.title, path: href('/nearby-mosques') }]),
          {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: t.nearby.metaTitle,
            description: t.nearby.metaDescription,
            url: absolute(href('/nearby-mosques')),
            inLanguage: lang,
            isPartOf: { '@type': 'WebSite', name: 'Rattil Quran', url: absolute('/') },
          },
        ]}
      />
      <header className="max-w-2xl">
        <h1 className="text-[36px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink sm:text-[44px]">{t.nearby.title}</h1>
        <p className="mt-3 text-[18px] leading-relaxed text-ink-2">{t.nearby.intro}</p>
      </header>
      <div className="mt-10">
        <NearbyMosques t={t.nearby} cities={cities} lang={lang} englishOnly={t.ui.drawer.englishOnly} />
      </div>
    </div>
  );
}
