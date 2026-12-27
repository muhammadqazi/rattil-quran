'use client';

import Link from '@/components/link';
import { usePathname } from 'next/navigation';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { AppleLogo, PlayLogo } from '@/components/landing/store-logos';
import { ThemeToggle } from '@/components/theme-toggle';
import { useNow } from '@/lib/client-stores';
import { HIJRI_MONTHS, hijriOf } from '@/lib/hijri';
import { LANGUAGES, isEnglishOnly, isLocale } from '@/lib/i18n/config';
import { fmt } from '@/lib/i18n/fmt';
import { SITE } from '@/lib/site';

import { useI18n } from './i18n';
import { LanguageSwitcher } from './language-switcher';
import { developersUrl } from './nav-items';
import { BrandMark } from '@/components/brand-mark';

type Item = { href: string; label: string; note?: string };
type Ui = ReturnType<typeof useI18n>['ui'];

const groups = (d: Ui['drawer'], lang: string): { title: string; items: Item[] }[] => [
  {
    title: d.quran,
    items: [
      { href: '/quran', label: d.allSurahs, note: d.allSurahsNote },
      { href: '/juz', label: d.byJuz, note: d.byJuzNote },
    ],
  },
  {
    title: d.hadith,
    items: [
      { href: '/hadith', label: d.allCollections, note: d.allCollectionsNote },
      { href: '/hadith/nawawi-40', label: d.nawawi, note: d.nawawiNote },
    ],
  },
  {
    title: d.prayer,
    items: [
      { href: '/prayer-times', label: d.prayerTimes, note: d.prayerTimesNote },
      { href: '/nearby-mosques', label: d.mosques, note: d.mosquesNote },
      { href: '/tools/qibla', label: d.qibla, note: d.qiblaNote },
      { href: '/mosques/add', label: d.addMosque, note: d.addMosqueNote },
    ],
  },
  {
    title: d.tools,
    items: [
      { href: '/tools/tasbih', label: d.tasbih },
      { href: '/tools/khatmah', label: d.khatmah },
      { href: '/tools/hijri', label: d.hijriCal },
      { href: '/tools/zakat', label: d.zakat },
    ],
  },
  {
    title: d.rattil,
    items: [
      { href: '/blog', label: d.articles },
      { href: '/support', label: d.support },
      { href: '/sources', label: d.sources },
      { href: '/privacy', label: d.privacy },
      { href: '/terms', label: d.terms },
      { href: developersUrl(lang), label: d.developers },
    ],
  },
];

const SURAHS = [
  { href: '/quran/al-fatihah', label: 'Al-Fatihah' },
  { href: '/quran/al-kahf', label: 'Al-Kahf' },
  { href: '/quran/ya-sin', label: 'Ya-Sin' },
  { href: '/quran/al-mulk', label: 'Al-Mulk' },
  { href: '/quran/ar-rahman', label: 'Ar-Rahman' },
  { href: '/quran/al-waqiah', label: "Al-Waqi'ah" },
];

const onHome = (h: Ui['drawer']['home']): Item[] => [
  { href: '/#read', label: h.read },
  { href: '/#listen', label: h.listen },
  { href: '/#pray', label: h.pray },
  { href: '/#remember', label: h.remember },
  { href: '/#faq-title', label: h.faq },
  { href: '/#download', label: h.download },
];

/** Today in the Hijri calendar (Umm al-Qura) and the Gregorian one, in the reader's language. */
function Today() {
  const { lang, ui } = useI18n();
  const now = useNow();
  if (!now) return <p className="h-5" />;
  const date = new Date(now);
  const tag = LANGUAGES[lang].tag;
  let hijri: string;
  if (lang === 'en') {
    const h = hijriOf(new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12)));
    hijri = fmt(ui.drawer.hijri, { d: h.d, month: HIJRI_MONTHS[h.m - 1], y: h.y });
  } else {
    hijri = new Intl.DateTimeFormat(`${tag}-u-ca-islamic-umalqura`, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  }
  return (
    <p className="text-[14px] text-ink-2">
      {hijri}, {date.toLocaleDateString(lang === 'en' ? 'en-GB' : tag, { weekday: 'long', day: 'numeric', month: 'long' })}
    </p>
  );
}

/**
 * The site's drawer: every section in one place, opened from the menu button in the header.
 * A modal <dialog>, so focus, Escape and the backdrop behave as people expect.
 */
export function NavDrawer({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  // The drawer's contents render on first open: closed, its headings would sit in the page before the <h1>.
  const [mounted, setMounted] = useState(false);
  const { lang, ui } = useI18n();
  const path = usePathname();
  const home = path === '/' || (path.split('/').length === 2 && isLocale(path.slice(1)));
  const close = () => ref.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => {
          // The page behind a modal drawer stays still; the dialog's close event lets it scroll again.
          document.documentElement.style.overflow = 'hidden';
          flushSync(() => setMounted(true));
          ref.current?.showModal();
        }}
        aria-haspopup="dialog"
        className={`inline-flex h-10 items-center gap-2 rounded-full px-3 text-[15px] text-ink transition-colors hover:bg-surface-2/70 ${className}`}>
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M4 8h16M4 16h10" strokeLinecap="round" />
        </svg>
        <span className="sr-only sm:not-sr-only">{ui.menu}</span>
      </button>

      <dialog
        ref={ref}
        aria-label={ui.drawer.label}
        onClose={() => document.documentElement.style.removeProperty('overflow')}
        onClick={(e) => {
          // A click on the backdrop lands on the dialog itself; a click on a link closes it too.
          if (e.target === e.currentTarget || (e.target as HTMLElement).closest('a')) close();
        }}
        className="drawer fixed inset-y-0 start-auto end-0 m-0 h-dvh max-h-none w-full max-w-[440px] translate-x-0 overflow-hidden border-s border-hairline bg-page p-0 text-ink opacity-100 transition-[translate,opacity,display,overlay] transition-discrete duration-300 ease-out-strong backdrop:bg-black/0 backdrop:backdrop-blur-0 backdrop:transition-[background-color,backdrop-filter,display,overlay] backdrop:transition-discrete backdrop:duration-300 not-open:translate-x-full rtl:not-open:-translate-x-full not-open:opacity-0 open:backdrop:bg-black/45 open:backdrop:backdrop-blur-[2px] starting:open:translate-x-full rtl:starting:open:-translate-x-full starting:open:opacity-0 starting:open:backdrop:bg-black/0 starting:open:backdrop:backdrop-blur-0 motion-reduce:transition-none">
        {mounted && (
          <div className="flex h-full flex-col">
            <div className="flex items-center gap-3 border-b border-hairline px-6 py-5">
              <div className="min-w-0">
                <p>
                  <BrandMark className="h-7" />
                </p>
                <Today />
              </div>
              <button
                type="button"
                onClick={close}
                aria-label={ui.close}
                className="ms-auto grid size-10 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 border-b border-hairline px-6 py-3">
              <span className="text-[14px] text-ink-2">{ui.language}</span>
              <LanguageSwitcher />
            </div>

            <nav aria-label={ui.drawer.everything} className="flex-1 overflow-y-auto overscroll-contain px-6 pb-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {home && (
                <section className="border-b border-hairline py-6">
                  <h2 className="text-[13px] text-ink-3">{ui.drawer.onThisPage}</h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {onHome(ui.drawer.home).map((i) => (
                      <li key={i.href}>
                        <Link href={i.href} className="block rounded-full border border-hairline px-3.5 py-1.5 text-[14px] text-ink-2 transition-colors hover:border-accent hover:text-accent">
                          {i.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {groups(ui.drawer, lang).map((g) => (
                <section key={g.title} className="border-b border-hairline py-6 last:border-b-0">
                  <h2 className="text-[13px] text-ink-3">{g.title}</h2>
                  <ul className={`mt-2 ${g.items.some((i) => i.note) ? '' : 'grid grid-cols-2 gap-x-4'}`}>
                    {g.items.map((i) => (
                      <li key={i.href}>
                        <Link href={i.href} className="group block py-2">
                          <span className="text-[18px] text-ink transition-colors group-hover:text-ink-2">{i.label}</span>
                          {lang !== 'en' && isEnglishOnly(i.href) && <span className="ms-2 text-[13px] text-ink-3">{ui.drawer.englishOnly}</span>}
                          {i.note && <span className="mt-0.5 block text-[14px] leading-snug text-ink-2">{i.note}</span>}
                        </Link>
                      </li>
                    ))}
                  </ul>
                  {g.title === ui.drawer.quran && (
                    <ul className="mt-3 flex flex-wrap gap-2" aria-label={ui.drawer.often}>
                      {SURAHS.map((s) => (
                        <li key={s.href}>
                          <Link href={s.href} className="block rounded-full bg-surface-2 px-3 py-1 text-[14px] text-ink-2 transition-colors hover:text-accent">
                            {s.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </nav>

            <div className="flex items-center gap-3 border-t border-hairline px-6 py-5">
              <a href={SITE.appStore} rel="noopener" className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-ink text-[15px] text-page transition-opacity hover:opacity-90 [&_svg]:size-[18px]">
                <AppleLogo />
                {ui.store.appStore}
              </a>
              <a href={SITE.playStore} rel="noopener" className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full border border-hairline bg-surface text-[15px] text-ink transition-colors hover:bg-surface-2 [&_svg]:size-4">
                <PlayLogo />
                {ui.store.play}
              </a>
              <ThemeToggle />
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
