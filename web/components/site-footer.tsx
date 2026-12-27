import Link from '@/components/link';

import { BrandMark } from '@/components/brand-mark';
import type { Dict } from '@/lib/i18n/dictionaries/en';
import { getI18n } from '@/lib/i18n/server';

const columns = (f: Dict['footer']) => [
  {
    title: f.read,
    links: [
      { href: '/quran', label: f.allSurahs },
      { href: '/juz', label: f.byJuz },
      { href: '/hadith', label: f.hadith },
      { href: '/hadith/bukhari', label: f.bukhari },
      { href: '/quran/al-kahf', label: f.kahf },
      { href: '/quran/ya-sin', label: f.yasin },
    ],
  },
  {
    title: f.pray,
    links: [
      { href: '/prayer-times', label: f.prayerTimes },
      { href: '/tools/qibla', label: f.qibla },
      { href: '/tools/tasbih', label: f.tasbih },
      { href: '/tools/hijri', label: f.hijri },
      { href: '/tools/zakat', label: f.zakat },
    ],
  },
  {
    title: f.rattil,
    links: [
      { href: '/blog', label: f.articles },
      { href: '/#apps', label: f.extension },
      { href: '/support', label: f.support },
      { href: '/sources', label: f.sources },
      { href: '/privacy', label: f.privacy },
      { href: '/terms', label: f.terms },
    ],
  },
  {
    title: f.involved,
    links: [
      { href: '/mosques/add', label: f.addMosque },
      { href: '/nearby-mosques', label: f.nearby },
      { href: '/report', label: f.report },
      { href: '/contact', label: f.contact },
      { href: 'https://developers.ratilquran.com', label: f.developers },
    ],
  },
];

export async function SiteFooter() {
  const { t } = await getI18n();
  const COLUMNS = columns(t.footer);
  return (
    <footer className="relative mt-24 border-t border-divider">
      <div className="mx-auto max-w-[1248px] px-5 pb-10 pt-16 sm:px-6">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-4 lg:grid-cols-[1.4fr_repeat(4,1fr)]">
          <div className="col-span-2 md:col-span-4 lg:col-span-1">
            <Link href="/" aria-label={t.ui.nav.home} className="inline-flex text-ink">
              <BrandMark className="h-[34px]" />
            </Link>
            <p className="mt-4 max-w-[260px] text-[14px] leading-[21px] text-ink-2">{t.footer.tagline}</p>
          </div>
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="text-[13px] font-medium text-ink-2">{c.title}</h2>
              <ul className="mt-4 flex flex-col gap-2.5">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-[15px] text-ink transition-colors hover:text-ink-2">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-divider pt-8 text-[13px] text-ink-2 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {t.footer.quranText}{' '}
            <a href="https://tanzil.net" rel="noopener" className="text-ink hover:text-ink-2">
              {t.quran.tanzil}
            </a>
          </p>
          <p dir="ltr">ratilquran.com</p>
        </div>
      </div>
    </footer>
  );
}
