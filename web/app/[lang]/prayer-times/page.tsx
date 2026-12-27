import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';
import Link from '@/components/link';

import { PrayerArc } from '@/components/landing/prayer-arc';
import { AlertsPanel } from '@/components/prayer/alerts-panel';
import { CITIES } from '@/lib/prayer';
import { JsonLd, breadcrumbs } from '@/lib/seo';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/prayer-times',
  title: 'Prayer times today, wherever you are',
  description: 'Today’s prayer times for your location or for cities around the world, with the Qibla direction and a 30-day timetable.',
});

export default function PrayerTimesIndex() {
  const byCountry = Object.entries(
    CITIES.reduce<Record<string, typeof CITIES>>((acc, c) => {
      (acc[c.countryName] ??= []).push(c);
      return acc;
    }, {}),
  ).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="px-5">
      <JsonLd data={breadcrumbs([{ name: 'Prayer times', path: '/prayer-times' }])} />
      <header className="mx-auto max-w-2xl pt-14 text-center sm:pt-20">
        <h1 className="text-[clamp(36px,5vw,56px)] font-semibold leading-[1.05] tracking-[-0.04em] text-ink">Prayer times</h1>
        <p className="mt-4 text-[18px] leading-relaxed text-ink-2">Today’s times for Makkah, or for wherever you are.</p>
      </header>
      <div className="mx-auto mt-12 max-w-[920px] rounded-[32px] border border-hairline bg-card p-6 sm:p-10">
        <PrayerArc />
      </div>
      <div className="mx-auto mt-6 max-w-[920px]">
        <AlertsPanel />
      </div>
      <section aria-labelledby="cities" className="mx-auto mt-24 max-w-[1200px] border-t border-divider pt-16">
        <h2 id="cities" className="text-[clamp(26px,3vw,34px)] font-semibold tracking-[-0.03em] text-ink">
          Prayer times by city
        </h2>
        <div className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {byCountry.map(([country, cities]) => (
            <div key={country}>
              <h3 className="text-[13px] font-medium text-ink-2">{country}</h3>
              <ul className="mt-3 space-y-2">
                {cities.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/prayer-times/${c.slug}`} className="text-[16px] text-ink hover:text-ink-2">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
