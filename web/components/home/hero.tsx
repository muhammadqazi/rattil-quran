import Link from '@/components/link';

import { Phone } from '@/components/landing/phone';
import { Ribbon } from '@/components/ribbon';
import { buttonClass } from '@/components/ui/button';
import { CheckIcon } from '@/components/ui/icons';
import { Container } from '@/components/ui/layout';
import { getI18n } from '@/lib/i18n/server';

/**
 * The landing hero: the grey band ribbon down the right, a phone with the mushaf, and on the left the
 * words of Al-Muzzammil 73:4 the app is named after, then what Rattil is. `verse` and `meaning` come
 * from the Tanzil and translation data, never typed by hand.
 */
export async function HomeHero({ verse, meaning }: { verse: string; meaning: string }) {
  const { t, lang } = await getI18n();
  // The Arabic line lines up with the copy: left on left-to-right pages, right on Arabic and Urdu.
  const align = lang === 'ar' || lang === 'ur' ? 'text-right' : 'text-left';
  const pr = t.home.promise;
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-divider">
      <div className="pointer-events-none absolute inset-y-0 end-0 -z-10 w-full opacity-25 lg:w-[62%] lg:opacity-100">
        <Ribbon id="hero-ribbon" />
      </div>
      <Container className="grid items-center gap-12 pb-16 pt-14 lg:min-h-[740px] lg:grid-cols-[minmax(0,1fr)_420px] lg:pb-24 lg:pt-24">
        <div className="max-w-[640px]">
          <p className="hero-in flex items-center gap-2.5 text-[14px] font-semibold text-ink-2" style={{ animationDelay: '0.1s' }}>
            <span className="size-[7px] rounded-full bg-accent" aria-hidden />
            {t.hero.caption}
          </p>
          <figure className="hero-in mt-5" style={{ animationDelay: '0.25s' }}>
            <blockquote lang="ar" dir="rtl" className={`quran text-[28px] leading-[56px] text-ink ${align}`}>
              {verse}
            </blockquote>
            {meaning && <figcaption className="mt-1 text-[15px] text-ink-2">“{meaning}”</figcaption>}
          </figure>
          <h1 id="hero-title" className="hero-in mt-8 text-balance text-[clamp(44px,6vw,76px)] font-semibold leading-[1.04] tracking-[-0.045em] text-ink" style={{ animationDelay: '0.4s' }}>
            {t.hero.title}
          </h1>
          <p className="hero-in mt-6 max-w-[560px] text-pretty text-[clamp(17px,1.6vw,20px)] leading-[1.55] text-ink-2" style={{ animationDelay: '0.55s' }}>
            {t.hero.body}
          </p>
          <div className="hero-in mt-9 flex flex-col gap-3 sm:flex-row" style={{ animationDelay: '0.7s' }}>
            <Link href="/quran" className={buttonClass('primary', 'lg')}>
              {t.hero.readOnline}
            </Link>
            <Link href="/#download" className={buttonClass('secondary', 'lg')}>
              {t.ui.nav.getApp}
            </Link>
          </div>
          <ul className="hero-in mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[14px] font-medium text-ink-2" style={{ animationDelay: '0.85s' }}>
            {[pr.ads.title, pr.account.title, pr.offline.title].map((c) => (
              <li key={c} className="flex items-center gap-2">
                <CheckIcon className="size-4 text-ink" />
                {c}
              </li>
            ))}
          </ul>
        </div>
        <div className="hero-in flex justify-center lg:justify-end" style={{ animationDelay: '0.5s' }}>
          <Phone
            src="/screens/home.png"
            lightSrc="/screens/home-light.png"
            alt={t.site.home.screens[0].alt}
            eager
            width="w-[min(250px,64vw)] lg:w-[300px]"
            className="shadow-[0_40px_90px_-30px_rgba(0,0,0,0.7)]"
          />
        </div>
      </Container>
    </section>
  );
}
