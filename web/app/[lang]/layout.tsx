import type { Metadata, Viewport } from 'next';
import { Amiri, Amiri_Quran, Aref_Ruqaa, Cairo, Manrope, Noto_Sans_Bengali } from 'next/font/google';

import { PrayerNotifier } from '@/components/prayer/prayer-notifier';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { ToastProvider } from '@/components/ui/toast';
import { I18nProvider } from '@/components/i18n';
import { LANGUAGES, LOCALES } from '@/lib/i18n/config';
import { alternates, brandName, getI18n } from '@/lib/i18n/server';
import { SITE } from '@/lib/site';

import './globals.css';

// Manrope is the interface face: one variable file covers weights 300 to 700. Only its Latin files
// preload; Cyrillic comes from the same family when a page has it (unicode-range).
const manrope = Manrope({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-manrope',
  display: 'swap',
});
const amiriQuran = Amiri_Quran({ subsets: ['arabic'], weight: '400', variable: '--font-amiri-quran', display: 'swap', preload: false });
const amiri = Amiri({ subsets: ['arabic'], weight: ['400', '700'], variable: '--font-amiri', display: 'swap', preload: false });
// Only Manrope (Latin) is preloaded: the others carry their script's unicode-range, so a browser
// downloads one only on a page with that script (preloading all of them sent ~1 MB of fonts to every page).
// Manrope has no Bengali; Noto Sans Bengali takes over for Bengali text.
const notoBengali = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-noto-bengali', display: 'swap', preload: false });
// Urdu is set in Cairo, the same clean face as the app's Arabic and Urdu; the Arabic interface uses Amiri.
const cairo = Cairo({ subsets: ['arabic', 'latin'], weight: ['400', '600', '700'], variable: '--font-cairo', display: 'swap', preload: false });
const arefRuqaa = Aref_Ruqaa({ subsets: ['arabic'], weight: ['400', '700'], variable: '--font-aref-ruqaa', display: 'swap', preload: false });

const SCRIPT_FONT: Partial<Record<string, string>> = {
  ur: 'var(--font-cairo), sans-serif',
  ar: 'var(--font-amiri), serif',
};

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return {
    metadataBase: new URL(SITE.url),
    title: { default: t.meta.siteTitle, template: `%s | ${brandName(lang)}` },
    description: t.meta.description,
    applicationName: SITE.name,
    openGraph: { type: 'website', siteName: SITE.name, locale: LANGUAGES[lang].tag },
    twitter: { card: 'summary_large_image' },
    alternates: alternates(lang, '/'),
    appleWebApp: { title: SITE.name },
    other: { 'apple-itunes-app': 'app-id=6819802177' },
  };
}

export const viewport: Viewport = {
  // Tells Safari the site has a dark look too, so its own banner ("Rattil Quran — Open in the App
  // Store") and other browser chrome are drawn to match, not white text on a light bar.
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

// Runs before first paint so the page never flashes the wrong theme.
const THEME_SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.dataset.theme=t;var r=localStorage.getItem('rattil.read');if(['verses','reading','translation','side'].indexOf(r)>=0)d.dataset.read=r;var a=localStorage.getItem('rattil.ar');if(['sm','md','lg','xl'].indexOf(a)>=0)d.dataset.ar=a}catch(e){d.dataset.theme='light'}})()`;

export default async function RootLayout({ children }: LayoutProps<'/[lang]'>) {
  const { lang, t } = await getI18n();
  return (
    <html
      lang={LANGUAGES[lang].tag}
      dir={LANGUAGES[lang].dir}
      // Urdu reads in Cairo and Arabic in Amiri; the interface face follows --font-serif.
      style={SCRIPT_FONT[lang] ? ({ '--font-serif': SCRIPT_FONT[lang] } as React.CSSProperties) : undefined}
      data-theme="light"
      data-read="verses"
      data-ar="md"
      suppressHydrationWarning
      className={`${manrope.variable} ${notoBengali.variable} ${cairo.variable} ${amiriQuran.variable} ${amiri.variable} ${arefRuqaa.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="relative isolate flex min-h-dvh flex-col" style={lang === 'ur' ? { lineHeight: 1.75 } : undefined}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-page">
          {t.ui.skip}
        </a>
        {/* The page frame: two faint hairlines run down the page at the edges of the content column. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 mx-auto hidden w-full max-w-[1248px] md:block">
          <div className="h-full border-x border-divider" />
        </div>
        <I18nProvider lang={lang} ui={t.ui}>
          <ToastProvider closeLabel={t.ui.close}>
            <SiteHeader />
            <main id="main" className="flex-1">
              {children}
            </main>
            <SiteFooter />
            <PrayerNotifier />
          </ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
