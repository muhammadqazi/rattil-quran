import type { Metadata } from 'next';

import { isEnglishOnly, localize } from '@/lib/i18n/config';
import { getI18n, pageMeta } from '@/lib/i18n/server';
import { JsonLd, breadcrumbs } from '@/lib/seo';
import Link from '@/components/link';

import { RubElHizb } from '@/components/rub-el-hizb';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return pageMeta({ lang, path: '/tools', title: t.tools.hub.metaTitle, description: t.tools.hub.description });
}

// The Arabic names sit above each card as an ornament (left out on the Arabic site, where the title says it).
const TOOLS = [
  { href: '/prayer-times', key: 'prayer', ar: 'مواقيت الصلاة' },
  { href: '/tools/qibla', key: 'qibla', ar: 'القبلة' },
  { href: '/tools/tasbih', key: 'tasbih', ar: 'التسبيح' },
  { href: '/tools/hijri', key: 'hijri', ar: 'التقويم الهجري' },
  { href: '/tools/khatmah', key: 'khatmah', ar: 'الختمة' },
  { href: '/tools/zakat', key: 'zakat', ar: 'الزكاة' },
] as const;

export default async function Tools() {
  const { lang, t } = await getI18n();
  const hub = t.tools.hub;
  const d = t.ui.drawer;
  const titles = { prayer: d.prayerTimes, qibla: d.qibla, tasbih: d.tasbih, hijri: d.hijriCal, khatmah: d.khatmah, zakat: d.zakat };
  return (
    <div className="px-5">
      <JsonLd data={breadcrumbs([{ name: t.tools.crumb, path: localize(lang, '/tools') }])} />
      <header className="mx-auto max-w-2xl pt-14 text-center sm:pt-16">
        <RubElHizb className="mx-auto size-10 text-accent" />
        <h1 className="mt-6 text-[clamp(32px,5vw,48px)] leading-tight tracking-[-0.02em] text-ink font-semibold">{hub.title}</h1>
        <p className="mt-4 text-[18px] leading-relaxed text-ink-2">{hub.intro}</p>
      </header>
      <ul className="mx-auto mt-12 grid max-w-5xl gap-px overflow-hidden rounded-[20px] border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <li key={tool.href} className="bg-page">
            <Link href={tool.href} className="group flex h-full flex-col gap-3 p-7 transition-colors hover:bg-surface-2">
              {lang !== 'ar' && (
                <span lang="ar" className="quran text-end text-[26px] leading-none text-accent">
                  {tool.ar}
                </span>
              )}
              <span className="text-[21px] text-ink group-hover:text-ink-2">
                {titles[tool.key]}
                {lang !== 'en' && isEnglishOnly(tool.href) && <span className="ms-2 text-[13px] text-ink-3">{d.englishOnly}</span>}
              </span>
              <span className="text-[15px] leading-relaxed text-ink-2">{hub[tool.key]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
