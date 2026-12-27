import type { Metadata } from 'next';
import Link from '@/components/link';

import { BrandMark } from '@/components/brand-mark';
import { Devices } from '@/components/home/devices';
import { HomeHero } from '@/components/home/hero';
import { Compare, Demo, Details, FeatureGrid, Screens, Promises, SourcesRow, Steps, Verse, WhatIs } from '@/components/home/sections';
import { ShowcaseExtension } from '@/components/home/showcase-extension';
import { ShowcaseWidgets } from '@/components/home/showcase-widgets';
import { FatihahDemo } from '@/components/landing/fatihah-demo';
import { ListenDemo } from '@/components/landing/listen-demo';
import { PrayerArc } from '@/components/landing/prayer-arc';
import { StoreButtons } from '@/components/landing/store-buttons';
import { Tasbih } from '@/components/landing/tasbih';
import { Ribbon } from '@/components/ribbon';
import { ArrowIcon } from '@/components/ui/icons';
import { Band, Container, Eyebrow, TwoTone } from '@/components/ui/layout';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n, pageMeta } from '@/lib/i18n/server';
import { RECITERS, SURAHS, localVerses, surahUrl, translatorOf, versesOf } from '@/lib/quran';
import { JsonLd, chromeExtension, mobileApp, website } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return pageMeta({ lang, path: '/', title: t.meta.homeTitle, description: t.meta.description, ownImage: true });
}


const POPULAR = ['al-kahf', 'ya-sin', 'al-mulk', 'ar-rahman', 'al-waqiah', 'al-baqarah', 'al-fatihah', 'maryam'];

export default async function Home() {
  const { lang, t, num } = await getI18n();
  const h = t.home;
  const x = t.site.home;
  const [opening, s54, s73, s73en, translator] = await Promise.all([localVerses(lang, 1), localVerses(lang, 54), localVerses(lang, 73), versesOf(73), translatorOf(lang)]);
  const fatihah = opening.map(({ a, ar, en }) => ({ a, ar, en }));
  const verse5417 = s54[16];
  const v734 = s73[3];
  // Pickthall's words for the command itself; other translations show the whole verse.
  // Arabic readers have the verse itself; the tafsir of 73:1-4 is too long for the hero.
  const meaning = lang === 'en' ? `…${s73en[3].en.split(' - ')[1].replace(/,$/, '')}` : lang === 'ar' ? '' : v734.en;
  const popular = POPULAR.map((slug) => SURAHS.find((s) => s.slug === slug)!);

  return (
    <>
      <JsonLd data={[mobileApp, chromeExtension, website]} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          inLanguage: lang,
          mainEntity: h.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
        }}
      />

      <HomeHero verse={s73en[3].ar.split(' ').slice(-3).join(' ')} meaning={meaning} />
      <SourcesRow t={h} />
      <WhatIs t={h} />
      <FeatureGrid t={h} s={x} />
      <Screens s={x} />
      <ShowcaseWidgets s={x} />
      <ShowcaseExtension s={x} cta={h.device.chrome.cta} />

      <section aria-labelledby="try-title" className="border-b border-divider pb-4 pt-20 sm:pt-28">
        <Container>
          <Eyebrow>{h.tryEyebrow}</Eyebrow>
          <TwoTone id="try-title" lead={h.tryTitle} className="text-[clamp(32px,4.4vw,52px)] leading-[1.06]" />
        </Container>
      </section>
      <Demo id="read" title={h.readTitle} visual={<FatihahDemo verses={fatihah} t={h.demo} />}>
        <p>{h.readBody}</p>
        <p>{h.readHint}</p>
      </Demo>
      <Demo id="listen" flip title={h.listenTitle} visual={<ListenDemo reciters={RECITERS} t={h.demo} />}>
        <p>{h.listenBody}</p>
      </Demo>
      <Demo id="pray" title={h.prayTitle} visual={<div className="w-full rounded-[24px] border border-hairline bg-card p-6 sm:p-8"><PrayerArc t={h.demo} /></div>}>
        <p>{h.prayBody}</p>
      </Demo>
      <Demo id="remember" flip title={h.rememberTitle} visual={<div className="w-full rounded-[24px] border border-hairline bg-card p-6 sm:p-8"><Tasbih t={h.demo} /></div>}>
        <p>{h.rememberBody}</p>
      </Demo>

      <Steps s={x} />
      <Details s={x} />
      <Promises t={h} />
      <Verse ar={verse5417.ar} en={verse5417.en} caption={fmt(h.verseCaption, { translator })} />
      <Compare s={x} />
      <Devices t={h} />

      <Band labelledBy="online-title">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <TwoTone id="online-title" lead={h.onlineTitle} className="text-[clamp(28px,3.4vw,40px)] leading-tight" />
          <Link href="/quran" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-ink hover:text-ink-2">
            {h.allSurahs}
            <ArrowIcon />
          </Link>
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-divider bg-divider lg:grid-cols-4">
          {popular.map((p) => (
            <li key={p.slug} className="bg-page">
              <Link href={surahUrl(p)} className="flex h-full flex-col justify-between gap-8 p-6 transition-colors hover:bg-card">
                <span lang="ar" className="quran text-end text-[30px] leading-none text-ink">
                  {p.arabic}
                </span>
                <span>
                  <span className="block text-[17px] font-semibold text-ink">{p.name}</span>
                  <span className="block text-[14px] text-ink-2">
                    {lang === 'en' ? `${p.meaning}, ` : ''}
                    {fmt(h.popularLine, { n: num(p.verses) })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Band>

      <Band>
        <div className="mx-auto max-w-[820px]">
          <TwoTone id="faq-title" lead={h.faqTitle} className="text-[clamp(28px,3.4vw,40px)] leading-tight" />
          <div className="mt-10 divide-y divide-divider border-y border-divider">
            {h.faq.map((f) => (
              <details key={f.q} className="group py-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-[19px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-hairline text-[18px] leading-none text-ink transition-transform duration-200 group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-[17px] leading-[28px] text-ink-2">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Band>

      <section id="download" aria-labelledby="download-title" className="scroll-mt-32 py-20 sm:py-28">
        <Container>
          <div className="relative isolate overflow-hidden rounded-[32px] border border-hairline bg-card px-6 py-16 sm:px-14 sm:py-20">
            <div className="pointer-events-none absolute inset-y-0 end-0 -z-10 w-[55%] opacity-50 max-md:w-full max-md:opacity-20">
              <Ribbon id="download-ribbon" />
            </div>
            <div className="max-w-xl">
              <BrandMark className="h-16 text-ink" />
              <h2 id="download-title" className="mt-8 text-balance text-[clamp(32px,4vw,44px)] font-semibold leading-[1.08] tracking-[-0.035em] text-ink">
                {h.downloadTitle}
              </h2>
              <p className="mt-4 max-w-md text-[17px] leading-[28px] text-ink-2">{h.downloadBody}</p>
              <StoreButtons chrome className="mt-9" />
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
