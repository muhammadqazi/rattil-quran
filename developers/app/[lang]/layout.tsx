import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic, JetBrains_Mono, Manrope } from 'next/font/google';

import { ToastProvider } from '@/components/ui/toast';
import { LANGUAGES, LOCALES, alternates } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { SITE } from '@/lib/site';
import { UI } from '@/lib/ui';

import '../globals.css';

// Manrope for text, 600 for titles; JetBrains Mono for code only. The رتّل mark is an SVG (components/logo.tsx).
const manrope = Manrope({ subsets: ['latin', 'latin-ext'], weight: 'variable', variable: '--font-manrope', display: 'swap' });
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin', 'latin-ext'], weight: ['400', '500'], variable: '--font-jetbrains-mono', display: 'swap' });
// Arabic text on the Arabic pages. Not preloaded: English pages never use it.
const plexArabic = IBM_Plex_Sans_Arabic({ subsets: ['arabic'], weight: ['300', '400', '500', '600', '700'], display: 'swap', preload: false });
// The faces alone, without next/font's stand-ins (Arial for every letter), for the Arabic font stack in
// globals.css: Manrope's face has no Arabic letters, so Arabic falls through to Plex while the Latin
// words in Arabic text (API, JSON, Google) stay in Manrope. Plex itself also has Latin letters, so it
// can't come first.
const face = (family: string) => family.split(',')[0];
const FACES = { '--font-manrope-face': face(manrope.style.fontFamily), '--font-plex-arabic': face(plexArabic.style.fontFamily) } as React.CSSProperties;

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const t = UI[lang];
  return {
    metadataBase: new URL(SITE.url),
    title: { default: t.meta.title, template: `%s | ${t.name}` },
    description: t.meta.description,
    applicationName: SITE.name,
    keywords: t.meta.keywords,
    openGraph: { type: 'website', siteName: t.name, locale: LANGUAGES[lang].og, url: alternates(lang, '/').canonical },
    twitter: { card: 'summary_large_image' },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

// Runs before first paint so the page never flashes the wrong theme. Same key as the website.
const THEME_SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';d.dataset.theme=t}catch(e){d.dataset.theme='light'}})()`;

export default async function RootLayout({ children }: LayoutProps<'/[lang]'>) {
  const lang = await getLang();
  return (
    <html
      lang={lang}
      dir={LANGUAGES[lang].dir}
      style={FACES}
      data-theme="light"
      suppressHydrationWarning
      className={`${manrope.variable} ${jetbrainsMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="skip">
          {UI[lang].skip}
        </a>
        <ToastProvider closeLabel={UI[lang].close}>
          <div id="main-wrap" className="flex flex-1 flex-col">
            {children}
          </div>
        </ToastProvider>
      </body>
    </html>
  );
}
