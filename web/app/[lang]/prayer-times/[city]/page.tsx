import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';
import Link from '@/components/link';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';

import { NextPrayer } from '@/components/prayer/next-prayer';
import { CITIES, LABELS, METHOD_NAMES, PRAYERS, SALAH, clockIn, compassWord, findCity, kmToKaaba, methodFor, qibla, timesOn, todayIn, type City } from '@/lib/prayer';
import { JsonLd, breadcrumbs } from '@/lib/seo';

// "Today" changes, so the page is worked out on each visit rather than frozen at build time.
export const dynamic = 'force-dynamic';

export function generateStaticParams() {
  return CITIES.map((c) => ({ city: c.slug }));
}

export async function generateMetadata({ params }: PageProps<'/[lang]/prayer-times/[city]'>): Promise<Metadata> {
  const c = findCity((await params).city);
  if (!c) return {};
  return pageMeta({
    lang: 'en',
    english: true,
    path: `/prayer-times/${c.slug}`,
    title: `Prayer Times in ${c.name} Today, Fajr to Isha`,
    description: `Accurate prayer times for ${c.name}, ${c.countryName}, today and for the month, by the ${METHOD_NAMES[methodFor(c.country)]} method, with the Qibla direction.`,
  });
}

const dateLabel = (y: number, m: number, d: number, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...opts }).format(new Date(Date.UTC(y, m - 1, d, 12)));

const hijriLabel = (y: number, m: number, d: number) =>
  new Intl.DateTimeFormat('en-GB-u-ca-islamic-umalqura', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(Date.UTC(y, m - 1, d, 12)),
  );

/** Today and the next 29 days for a city, recomputed every hour so "today" stays today. */
async function Timetable({ city }: { city: City }) {
  const { y, m, d } = todayIn(city.tz);
  const opts = { country: city.country };
  const today = timesOn(city.lat, city.lng, y, m, d, opts);
  const month = Array.from({ length: 30 }, (_, i) => {
    const date = new Date(Date.UTC(y, m - 1, d + i));
    const [yy, mm, dd] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
    return { key: `${yy}-${mm}-${dd}`, label: dateLabel(yy, mm, dd, { weekday: 'short', day: 'numeric', month: 'short' }), t: timesOn(city.lat, city.lng, yy, mm, dd, opts) };
  });

  return (
    <>
      <p className="mt-3 text-center text-[16px] text-ink-2">
        {dateLabel(y, m, d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, {hijriLabel(y, m, d)}
      </p>

      <ul className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-divider bg-divider sm:grid-cols-3 lg:grid-cols-6">
        {PRAYERS.map((p) => (
          <li key={p} className="bg-page px-5 py-6 text-center">
            <p className="text-[15px] text-ink-2">{LABELS[p].en}</p>
            <p lang="ar" className="quran text-[18px] leading-snug text-accent">
              {LABELS[p].ar}
            </p>
            <p className="mt-2 whitespace-nowrap text-[clamp(20px,2.2vw,26px)] font-semibold tabular-nums text-ink">{clockIn(today[p], city.tz)}</p>
          </li>
        ))}
      </ul>
      <div className="mt-8 text-center">
        <NextPrayer times={SALAH.map((p) => ({ name: LABELS[p].en, at: today[p].toISOString() }))} />
      </div>

      <section aria-labelledby="month" className="mx-auto mt-20 max-w-4xl">
        <h2 id="month" className="text-[26px] text-ink font-semibold tracking-[-0.02em]">
          The next 30 days in {city.name}
        </h2>
        <div className="mt-6 overflow-x-auto rounded-[24px] border border-hairline">
          <table className="w-full min-w-[640px] text-start text-[15px]">
            <thead className="bg-card text-ink-2">
              <tr>
                <th scope="col" className="px-5 py-3 font-normal">
                  Date
                </th>
                {PRAYERS.map((p) => (
                  <th key={p} scope="col" className="px-3 py-3 font-normal">
                    {LABELS[p].en}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {month.map((row, i) => (
                <tr key={row.key} className={i === 0 ? 'bg-wash' : ''}>
                  <th scope="row" className="whitespace-nowrap px-5 py-3 font-medium text-ink">
                    {row.label}
                  </th>
                  {PRAYERS.map((p) => (
                    <td key={p} className="whitespace-nowrap px-3 py-3 tabular-nums text-ink-2">
                      {clockIn(row.t[p], city.tz)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

async function CityPageContent({ params }: { params: PageProps<'/[lang]/prayer-times/[city]'>['params'] }) {
  const city = findCity((await params).city);
  if (!city) notFound();
  const bearing = qibla(city.lat, city.lng);
  const km = Math.round(kmToKaaba(city.lat, city.lng));
  const method = METHOD_NAMES[methodFor(city.country)];
  const nearby = CITIES.filter((c) => c.country === city.country && c.slug !== city.slug);

  return (
    <div className="px-5">
      <JsonLd
        data={breadcrumbs([
          { name: 'Prayer times', path: '/prayer-times' },
          { name: city.name, path: `/prayer-times/${city.slug}` },
        ])}
      />
      <header className="mx-auto max-w-3xl pt-14 text-center sm:pt-16">
        <nav aria-label="Breadcrumb" className="text-[14px] text-ink-3">
          <Link href="/prayer-times" className="hover:text-ink">
            Prayer times
          </Link>
          <span className="mx-2">/</span>
          <span>{city.countryName}</span>
        </nav>
        <h1 className="mt-6 text-[clamp(36px,5vw,56px)] font-semibold leading-[1.05] tracking-[-0.04em] text-ink">Prayer times in {city.name}</h1>
      </header>

      <Timetable city={city} />

      <section aria-labelledby="about" className="mx-auto mt-20 grid max-w-4xl gap-10 sm:grid-cols-2">
        <div>
          <h2 id="about" className="text-[22px] font-semibold tracking-[-0.02em] text-ink">
            How these times are worked out
          </h2>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-2">
            Calculated for {city.name} with the {method} method, the one generally followed in {city.countryName}, with the standard (Shafi’i,
            Maliki, Hanbali) time for Asr. Times can differ by a few minutes from a local mosque; the Rattil Quran app lets you choose the
            method, use the Hanafi Asr and adjust each prayer.
          </p>
        </div>
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">Qibla in {city.name}</h2>
          <p className="mt-3 text-[16px] leading-relaxed text-ink-2">
            {km < 15
              ? 'In Makkah, the Kaaba itself is the Qibla.'
              : `Face ${Math.round(bearing)}° clockwise from true north, towards the ${compassWord(bearing)}. The Kaaba is ${km.toLocaleString('en-US')} km away.`}
          </p>
          {nearby.length > 0 && (
            <p className="mt-6 text-[16px] text-ink-2">
              Also in {city.countryName}:{' '}
              {nearby.map((c, i) => (
                <span key={c.slug}>
                  {i > 0 && ', '}
                  <Link href={`/prayer-times/${c.slug}`} className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
                    {c.name}
                  </Link>
                </span>
              ))}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

/**
 * Every known city is prerendered whole; an unknown one is
 * Checked before the Suspense boundary: notFound() inside it comes after the response has started,
 * so an unknown address went out as 200 + noindex (a soft 404) instead of a real 404.
 */
export default async function CityPage({ params }: PageProps<'/[lang]/prayer-times/[city]'>) {
  if (!findCity((await params).city)) notFound();
  return (
    <Suspense fallback={<div className="min-h-[60vh]" />}>
      <CityPageContent params={params} />
    </Suspense>
  );
}
