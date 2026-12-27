import type { Metadata } from 'next';
import Link from 'next/link';

import { CodeTabs } from '@/components/code-tabs';
import { highlightHtml } from '@/components/code';
import { Ribbon } from '@/components/ribbon';
import { SitePage } from '@/components/shell';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/chip';
import { Icon } from '@/components/ui/icon';
import { alternates, localize } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { ENDPOINTS, endpoint } from '@/lib/reference';
import { SITE } from '@/lib/site';
import { UI } from '@/lib/ui';

export async function generateMetadata(): Promise<Metadata> {
  return { alternates: alternates(await getLang(), '/') };
}

const REQUEST = `curl -H "Authorization: Bearer rtl_live_…" \\
  "${SITE.api}/v1/mosques/nearby?lat=51.5155&lng=-0.0716"`;

export default async function Home() {
  const lang = await getLang();
  const ui = UI[lang];
  const t = ui.homePage;
  // The reference's example answer, for this request (the default radius and limit).
  const example = endpoint('nearby')!.responses[0].example as Record<string, unknown>;
  const answer = JSON.stringify({ ...example, query: { lat: 51.5155, lng: -0.0716, radius: 3000, limit: 20, kind: null } }, null, 2);
  const pad = 'px-[clamp(20px,5.5vw,80px)]';
  const h2 = 'text-[clamp(30px,3.4vw,40px)] leading-[1.15] font-semibold tracking-[-1.2px]';
  const arrow = <Icon name="next" size={16} className="rtl:rotate-180" />;

  return (
    <SitePage>
      <main id="main" className="flex flex-col pb-[72px]">
        {/* Hero: the promise on one side, a real request and answer on the other. */}
        <section className={`${pad} grid items-start gap-[clamp(40px,5vw,72px)] pt-[clamp(48px,6.5vw,96px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,580px)]`}>
          <div className="max-w-[640px]">
            <Badge>{t.eyebrow}</Badge>
            <h1 className="mt-7 text-[clamp(40px,5.6vw,68px)] leading-[1.06] font-semibold tracking-[-2.6px]">{t.title}</h1>
            <p className="mt-6 text-[clamp(17px,1.6vw,20px)] leading-[1.55] text-ink-2">{t.lead}</p>
            <div className="mt-10 flex flex-wrap gap-3">
              <ButtonLink href={localize(lang, '/dashboard')} variant="primary" size="lg">
                {ui.getKey}
              </ButtonLink>
              <ButtonLink href={localize(lang, '/docs/quickstart')} size="lg">
                {ui.readDocs}
              </ButtonLink>
            </div>
          </div>
          <div className="hero-code flex min-w-0 flex-col gap-4">
            <CodeTabs title={t.request} tabs={[{ id: 'curl', label: 'curl', code: REQUEST, html: highlightHtml(REQUEST, 'sh') }]} />
            <CodeTabs title={t.response} tabs={[{ id: '200', label: '200', code: answer, html: highlightHtml(answer, 'json') }]} />
          </div>
        </section>

        {/* Three reasons, under hairlines. */}
        <ul className={`${pad} grid gap-10 pt-[72px] md:grid-cols-3`}>
          {t.points.map((p) => (
            <li key={p.title} className="border-t border-border pt-[22px]">
              <h2 className="text-[20px] leading-[26px] tracking-[-0.3px]">{p.title}</h2>
              <p className="mt-2.5 text-[16px] leading-[25px] text-ink-2">{p.text}</p>
            </li>
          ))}
        </ul>

        {/* The endpoints, as rows. */}
        <section aria-labelledby="ep-h" className={`${pad} grid gap-[clamp(28px,5vw,72px)] pt-[88px] lg:grid-cols-[360px_minmax(0,1fr)]`}>
          <div>
            <h2 id="ep-h" className={h2}>
              {t.endpoints}
            </h2>
            <p className="mt-3.5 text-[16px] leading-[25px] text-ink-2">
              {t.baseUrl[0]}
              <code dir="ltr" className="text-[14px] text-ink">
                {SITE.api}
              </code>
              {t.baseUrl[1]}
            </p>
            <Link href={localize(lang, '/reference/nearby')} className="mt-5 inline-flex items-center gap-1.5 text-[15px] font-semibold hover:text-ink-2">
              {t.reference} {arrow}
            </Link>
          </div>
          <ul className="border-t border-divider">
            {ENDPOINTS.map((e) => (
              <li key={e.slug}>
                <Link
                  href={localize(lang, `/reference/${e.slug}`)}
                  className="grid gap-x-7 gap-y-2 border-b border-divider py-[26px] transition-colors hover:bg-surface/40 md:grid-cols-[260px_minmax(0,1fr)_110px]">
                  <span className="flex items-center gap-2.5">
                    <span className="verb">{e.method}</span>
                    <code dir="ltr" className="text-[14px]">
                      {e.path}
                    </code>
                  </span>
                  <span className="flex flex-col gap-1.5">
                    <span className="text-[17px] leading-[22px] font-semibold">{e.title[lang]}</span>
                    <span className="text-[15px] leading-[23px] text-ink-2">{e.summary[lang]}</span>
                  </span>
                  <span className="text-[13px] leading-6 text-ink-2 md:text-end">{e.auth ? t.apiKey : t.noKey}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Credit: how a photo is shown, and why. */}
        <section aria-labelledby="credit-h" className={`${pad} grid items-center gap-[clamp(28px,5vw,72px)] pt-[88px] lg:grid-cols-2`}>
          <figure className="m-0 overflow-hidden rounded-3xl border border-border" aria-label={t.credit.sample}>
            <div className="photo-ph relative h-[200px]" aria-hidden />
            <figcaption className="flex flex-col gap-1.5 px-[22px] py-5">
              <span className="text-[18px] leading-6 font-semibold">East London Mosque</span>
              <span className="text-[14px] leading-5 text-ink-2">82-92 Whitechapel Rd · 489 m</span>
              <span className="mt-2 border-t border-divider pt-3 text-[13px] leading-[19px] text-ink-2">
                {t.credit.photo}: {t.credit.author} · <span className="underline underline-offset-3">CC BY-SA 4.0</span> ·{' '}
                <span className="underline underline-offset-3">{t.credit.source}</span>
                <br />
                {t.credit.data}
              </span>
            </figcaption>
          </figure>
          <div>
            <h2 id="credit-h" className={h2}>
              {t.credit.title}
            </h2>
            <p className="mt-4 text-[17px] leading-[27px] text-ink-2">{t.credit.text}</p>
            <Link href={localize(lang, '/docs/attribution')} className="mt-5 inline-flex items-center gap-1.5 text-[15px] font-semibold hover:text-ink-2">
              {t.credit.link} {arrow}
            </Link>
          </div>
        </section>

        {/* Three steps. */}
        <section aria-labelledby="steps-h" className={`${pad} pt-[88px]`}>
          <h2 id="steps-h" className={h2}>
            {t.steps.title}
          </h2>
          <ol className="mt-9 grid gap-5 md:grid-cols-3">
            {t.steps.items.map((s, i) => (
              <li key={s.title} className="flex min-h-[190px] flex-col gap-3.5 rounded-3xl border border-border p-[26px]">
                <span
                  className={`grid size-10 place-items-center rounded-full text-[15px] font-semibold ${i === 0 ? 'bg-accent text-on-accent' : 'border border-border'}`}
                  aria-hidden>
                  {i + 1}
                </span>
                <span className="text-[20px] leading-[26px] font-semibold tracking-[-0.3px]">{s.title}</span>
                <span className="text-[15px] leading-[23px] text-ink-2">{s.text}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* The last call, with the ribbon. */}
        <section aria-labelledby="cta-h" className={`mx-[clamp(20px,5.5vw,80px)] mt-[88px]`}>
          <div className="art art-cta min-h-[300px]">
            <Ribbon className="opacity-90 max-md:opacity-35" />
            <div className="relative max-w-[620px] px-[clamp(24px,4.5vw,64px)] py-[52px]">
              <h2 id="cta-h" className="text-[clamp(34px,4vw,48px)] leading-[1.12] font-semibold tracking-[-1.6px]">
                {t.cta.title}
              </h2>
              <p className="art-text mt-4 text-[17px] leading-[27px]">{t.cta.text}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href={localize(lang, '/dashboard')} variant="primary" size="lg">
                  {ui.getKey}
                </ButtonLink>
                <ButtonLink href={localize(lang, '/docs/quickstart')} size="lg">
                  {ui.readDocs}
                </ButtonLink>
              </div>
            </div>
          </div>
        </section>
      </main>
    </SitePage>
  );
}
