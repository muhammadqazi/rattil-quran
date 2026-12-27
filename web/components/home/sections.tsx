import type { ReactNode } from 'react';

import { Phone } from '@/components/landing/phone';
import { StackCards } from '@/components/stack-cards';
import { CheckIcon } from '@/components/ui/icons';
import { Band, Checks, Container, Eyebrow, TwoTone } from '@/components/ui/layout';
import { Reveal } from '@/components/ui/reveal';
import { ACCOUNTS } from '@/lib/features';
import type { Dict } from '@/lib/i18n/dictionaries/en';

/**
 * The landing page's sections, in the boxed black-and-white layout: each section is closed by a
 * hairline, cards and grids are drawn with 1px lines, and nothing large is filled with the inverse
 * colour. Words come from the dictionaries; scripture comes from the data files.
 */

type H = { t: Dict['home']; s: Dict['site']['home'] };

const SOURCES = ['Tanzil Project', 'King Fahd Complex', 'Quran Foundation', 'mp3quran.net', 'Sahih al-Bukhari', 'Sahih Muslim'];

export function SourcesRow({ t }: { t: Dict['home'] }) {
  return (
    <section aria-labelledby="sources-title" className="border-b border-divider py-14">
      <Container>
        <h2 id="sources-title" className="mb-8 flex items-center gap-2.5 text-[14px] font-semibold text-ink-2">
          <span className="size-[7px] rounded-full bg-accent" aria-hidden />
          {t.sourcesEyebrow}
        </h2>
        <ul className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
          {SOURCES.map((s) => (
            <li key={s} className="text-[clamp(17px,1.8vw,22px)] font-medium tracking-[-0.02em] text-ink-2">
              {s}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export function WhatIs({ t }: { t: Dict['home'] }) {
  return (
    <Band>
      <div className="grid gap-8 lg:grid-cols-[60%_1fr] lg:gap-16">
        <Reveal>
          <Eyebrow>{t.whatEyebrow}</Eyebrow>
          <h2 className="text-balance text-[clamp(28px,3.4vw,40px)] font-semibold leading-[1.15] tracking-[-0.03em] text-ink">{t.whatTitle}</h2>
        </Reveal>
        <Reveal delay={100} className="lg:pt-10">
          <p className="text-[17px] leading-[28px] text-ink-2">{t.whatBody}</p>
        </Reveal>
      </div>
    </Band>
  );
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const ICONS: Record<string, ReactNode> = {
  mushaf: <path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5m0-13c2-1.5 5-2 8-1.5v13c-3-.5-6 0-8 1.5m0-13v13" />,
  meaning: <path d="M5 6h14M5 10h14M5 14h9M5 18h6" />,
  tafsir: <path d="M5 5h14v10H10l-5 4V5Zm4 4h6M9 12h4" />,
  recitation: <path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" />,
  prayer: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  qibla: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
  ramadan: <path d="M18.5 15.5A7.5 7.5 0 0 1 8.5 5.5a7.5 7.5 0 1 0 10 10Z" />,
};
const FEATURES = ['mushaf', 'meaning', 'tafsir', 'recitation', 'prayer', 'qibla', 'ramadan'] as const;

/** Seven features in a grid of hairlines; the first is the wide one. */
export function FeatureGrid({ t, s }: H) {
  return (
    <Band labelledBy="features-title">
      <Reveal>
        <Eyebrow>{s.featuresEyebrow}</Eyebrow>
        <TwoTone id="features-title" lead={s.featuresTitle} rest={s.featuresRest} />
      </Reveal>
      <ul className="mt-14 grid grid-cols-1 gap-px overflow-hidden rounded-[24px] border border-divider bg-divider sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((k, i) => (
          <li key={k} className={`flex flex-col px-7 py-8 sm:min-h-[220px] ${i === 0 ? 'bg-card sm:col-span-2' : 'bg-page'}`}>
            <span className="grid size-12 place-items-center rounded-full border border-hairline text-ink">
              <svg viewBox="0 0 24 24" className="size-[22px]" aria-hidden {...stroke}>
                {ICONS[k]}
              </svg>
            </span>
            <h3 className={`mt-6 font-semibold sm:mt-auto sm:pt-8 tracking-[-0.02em] text-ink ${i === 0 ? 'text-[30px] leading-[1.15]' : 'text-[20px]'}`}>{t.feature[k].title}</h3>
            <p className={`mt-2 text-ink-2 ${i === 0 ? 'max-w-md text-[17px] leading-[26px]' : 'text-[15px] leading-[22px]'}`}>{t.feature[k].body}</p>
          </li>
        ))}
      </ul>
    </Band>
  );
}

const SCREENS: Record<string, { src: string; light?: string }> = {
  home: { src: '/screens/home.png', light: '/screens/home-light.png' },
  reader: { src: '/screens/reader.png' },
  verses: { src: '/screens/verses.png' },
  tafsir: { src: '/screens/tafsir.png' },
  player: { src: '/screens/player.png' },
  prayer: { src: '/screens/prayer.png' },
  mosques: { src: '/screens/mosques.png' },
  share: { src: '/screens/share.png' },
};

/** The app's screens (from its design) as cards that stack while you scroll; the phone alternates sides. */
export function Screens({ s }: { s: Dict['site']['home'] }) {
  return (
    <Band labelledBy="screens-title">
      <Reveal>
        <Eyebrow>{s.galleryEyebrow}</Eyebrow>
        <TwoTone id="screens-title" lead={s.galleryTitle} rest={s.galleryRest} />
      </Reveal>
      <StackCards
        className="mt-14"
        cards={s.screens.map((sc, i) => {
          const shot = SCREENS[sc.key];
          return {
            key: sc.key,
            label: sc.title,
            content: (
              <div className={`flex flex-col gap-8 p-6 sm:p-10 lg:h-[580px] lg:flex-row lg:items-stretch lg:gap-14 lg:p-12 ${i % 2 ? 'lg:flex-row-reverse' : ''}`}>
                <div className="flex w-full flex-col lg:flex-1 lg:py-2">
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-full border border-hairline text-[14px] font-semibold tabular-nums text-ink" aria-hidden>
                      {i + 1}
                    </span>
                    <span className="text-[13px] font-medium tabular-nums text-ink-3" aria-hidden>
                      {i + 1} / {s.screens.length}
                    </span>
                  </div>
                  <h3 className="mt-6 text-[30px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink sm:text-[44px] lg:mt-auto">{sc.title}</h3>
                  <p className="mt-4 max-w-[440px] text-[16px] leading-[26px] text-ink-2 sm:text-[18px] sm:leading-[29px]">{sc.body}</p>
                  <ul className="mt-8 border-t border-hairline lg:mt-10">
                    {sc.points.map((p) => (
                      <li key={p} className="flex items-center gap-3 border-b border-hairline py-3.5 text-[15px] leading-6 text-ink">
                        <CheckIcon className="size-4 shrink-0 text-ink-2" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="relative flex w-full justify-center overflow-hidden rounded-[22px] border border-hairline bg-page pt-10 lg:h-full lg:w-[500px] lg:pt-12">
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/3 mx-auto size-[420px] rounded-full bg-ink/[0.05] blur-3xl" />
                  <div className="relative h-[340px] sm:h-[440px] lg:h-auto">
                    <Phone src={shot.src} lightSrc={shot.light} alt={sc.alt} width="w-[230px] sm:w-[280px] lg:w-[300px]" className="shadow-none" />
                  </div>
                </div>
              </div>
            ),
          };
        })}
      />
    </Band>
  );
}

/** One of the app's tools, live: words on one side, the working thing in a card on the other. */
export function Demo({ id, title, children, visual, flip }: { id: string; title: string; children: ReactNode; visual: ReactNode; flip?: boolean }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-32 border-b border-divider py-16 sm:py-20">
      <Container className={`grid items-center gap-12 lg:grid-cols-2 lg:gap-20 ${flip ? 'lg:[&>*:first-child]:order-2' : ''}`}>
        <Reveal className="max-w-xl">
          <h3 id={`${id}-title`} className="text-balance text-[clamp(28px,3vw,38px)] font-semibold leading-[1.1] tracking-[-0.03em] text-ink">
            {title}
          </h3>
          <div className="mt-5 space-y-4 text-pretty text-[17px] leading-[28px] text-ink-2">{children}</div>
        </Reveal>
        <Reveal delay={100} className="flex justify-center">
          {visual}
        </Reveal>
      </Container>
    </section>
  );
}

/** How it works: four boxed steps. */
export function Steps({ s }: { s: Dict['site']['home'] }) {
  return (
    <Band labelledBy="steps-title">
      <Reveal>
        <Eyebrow>{s.stepsEyebrow}</Eyebrow>
        <TwoTone id="steps-title" lead={s.stepsTitle} rest={s.stepsRest} />
      </Reveal>
      <ol className="mt-14 grid grid-cols-1 gap-px overflow-hidden rounded-[24px] border border-divider bg-divider sm:grid-cols-2 lg:grid-cols-4">
        {s.steps.map((st, i) => (
          <li key={st.title} className="flex flex-col bg-page p-7">
            <span className="text-[13px] font-semibold tabular-nums text-ink-3" aria-hidden>
              {String(i + 1).padStart(2, '0')}
            </span>
            <h3 className="mt-10 text-[20px] font-semibold tracking-[-0.02em] text-ink">{st.title}</h3>
            <p className="mt-2 text-[15px] leading-[23px] text-ink-2">{st.body}</p>
          </li>
        ))}
      </ol>
    </Band>
  );
}

/** Everything in the app, in six boxed lists (from the store description). */
export function Details({ s }: { s: Dict['site']['home'] }) {
  return (
    <Band labelledBy="details-title">
      <Reveal>
        <Eyebrow>{s.detailsEyebrow}</Eyebrow>
        <TwoTone id="details-title" lead={s.detailsTitle} rest={s.detailsRest} />
      </Reveal>
      <div className="mt-14 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {s.details.map((d, i) => (
          <Reveal key={d.title} delay={(i % 3) * 70} className="rounded-[24px] border border-hairline bg-card p-7">
            <h3 className="text-[20px] font-semibold tracking-[-0.02em] text-ink">{d.title}</h3>
            <Checks items={d.points} className="mt-5 text-ink-2 [&_li]:text-[15px]" />
          </Reveal>
        ))}
      </div>
    </Band>
  );
}

/** What the website does and what only the app does. */
export function Compare({ s }: { s: Dict['site']['home'] }) {
  const yes = (
    <>
      <CheckIcon className="mx-auto size-5 text-ink" />
      <span className="sr-only">{s.compareYes}</span>
    </>
  );
  return (
    <Band labelledBy="compare-title">
      <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
        <Reveal>
          <Eyebrow>{s.compareEyebrow}</Eyebrow>
          <TwoTone id="compare-title" lead={s.compareTitle} rest={s.compareRest} className="text-[clamp(30px,3.6vw,42px)] leading-[1.1]" />
          <div className="mt-10 border-t border-divider pt-6">
            <h3 className="text-[17px] font-semibold text-ink">{s.languagesTitle}</h3>
            <p className="mt-2 max-w-md text-[15px] leading-[23px] text-ink-2">{s.languagesBody}</p>
          </div>
        </Reveal>
        <Reveal delay={100}>
          <div className="overflow-hidden rounded-[24px] border border-hairline">
          <table className="w-full text-[15px]">
            <thead>
              <tr className="border-b border-hairline bg-card text-[13px] text-ink-2">
                <th scope="col" className="px-5 py-4 text-start font-medium">
                  {s.compareFeature}
                </th>
                <th scope="col" className="w-28 px-3 py-4 font-medium">
                  {s.compareWeb}
                </th>
                <th scope="col" className="w-28 px-3 py-4 font-medium">
                  {s.compareApp}
                </th>
              </tr>
            </thead>
            <tbody>
              {s.compare.map((r) => (
                <tr key={r.label} className="border-b border-divider last:border-b-0">
                  <th scope="row" className="px-5 py-4 text-start font-normal text-ink">
                    {r.label}
                  </th>
                  <td className="px-3 py-4 text-center">
                    {r.web ? (
                      yes
                    ) : (
                      <>
                        <span className="text-ink-3" aria-hidden>
                          —
                        </span>
                        <span className="sr-only">{s.compareNo}</span>
                      </>
                    )}
                  </td>
                  <td className="px-3 py-4 text-center">{yes}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </Reveal>
      </div>
    </Band>
  );
}

/** Six promises in a grid of hairlines. */
export function Promises({ t }: { t: Dict['home'] }) {
  const pr = t.promise;
  const items = [
    { title: pr.ads.title, text: pr.ads.body },
    { title: pr.account.title, text: ACCOUNTS ? pr.account.bodyAccounts : pr.account.body },
    { title: pr.data.title, text: pr.data.body },
    { title: pr.offline.title, text: pr.offline.body },
    { title: pr.sources.title, text: pr.sources.body },
    { title: pr.themes.title, text: pr.themes.body },
  ];
  return (
    <Band labelledBy="promises-title">
      <div className="grid gap-8 lg:grid-cols-[60%_1fr] lg:gap-16">
        <Reveal>
          <Eyebrow>{t.promisesEyebrow}</Eyebrow>
          <TwoTone id="promises-title" lead={t.promisesTitle} />
        </Reveal>
        <Reveal delay={100} className="lg:pt-10">
          <p className="text-[17px] leading-[28px] text-ink-2">{t.promisesBody}</p>
        </Reveal>
      </div>
      <ul className="mt-14 grid grid-cols-1 gap-px overflow-hidden rounded-[24px] border border-divider bg-divider sm:grid-cols-2 lg:grid-cols-3">
        {items.map((p) => (
          <li key={p.title} className="bg-page px-7 py-9 sm:min-h-[200px]">
            <CheckIcon className="size-5 text-ink" />
            <h3 className="mt-8 text-[20px] font-semibold tracking-[-0.02em] text-ink">{p.title}</h3>
            <p className="mt-2 text-[15px] leading-[23px] text-ink-2">{p.text}</p>
          </li>
        ))}
      </ul>
    </Band>
  );
}

/** Al-Qamar 54:17, from the Tanzil text, with its meaning. */
export function Verse({ ar, en, caption }: { ar: string; en: string; caption: string }) {
  return (
    <section className="border-b border-divider py-24 sm:py-32">
      <Container className="text-center">
        <Reveal>
          <p lang="ar" dir="rtl" className="quran text-[clamp(30px,4vw,44px)] leading-[2] text-ink">
            {ar}
          </p>
          <p className="mx-auto mt-6 max-w-3xl text-pretty text-[clamp(20px,2.2vw,26px)] font-medium leading-[1.4] tracking-[-0.02em] text-ink">{en}</p>
          <p className="mt-4 text-[14px] text-ink-3">{caption}</p>
        </Reveal>
      </Container>
    </section>
  );
}
