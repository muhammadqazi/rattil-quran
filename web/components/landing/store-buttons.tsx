import { getI18n } from '@/lib/i18n/server';
import { SITE } from '@/lib/site';

import { AppleLogo, PlayLogo } from './store-logos';

const base =
  'group inline-flex h-14 min-w-[188px] items-center gap-3 rounded-2xl border border-hairline px-5 text-start text-ink transition-[border-color,transform] duration-150 hover:border-ink-3 active:scale-[0.97]';

/** A browser window with a puzzle piece, the sign for an extension. */
const ChromeMark = () => (
  <svg viewBox="0 0 24 24" className="size-[22px]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden>
    <rect x="2.5" y="4" width="19" height="16" rx="2.5" />
    <path d="M2.5 8h19M9 12h2.2a1.2 1.2 0 1 1 2.4 0H16v2.2a1.2 1.2 0 1 0 0 2.4V18H9z" />
  </svg>
);

/** The App Store and Google Play (and, with `chrome`, the Chrome Web Store) as outlined buttons. */
export async function StoreButtons({ chrome = false, className = '' }: { chrome?: boolean; className?: string }) {
  const { t } = await getI18n();
  const s = t.ui.store;
  const items = [
    { href: SITE.appStore, icon: <AppleLogo />, small: s.appStoreSmall, big: s.appStore },
    { href: SITE.playStore, icon: <PlayLogo />, small: s.playSmall, big: s.play },
    ...(chrome ? [{ href: SITE.chromeWebStore, icon: <ChromeMark />, small: t.home.device.chrome.title, big: t.home.device.chrome.cta }] : []),
  ];
  return (
    <div className={`flex flex-col gap-3 sm:flex-row sm:flex-wrap ${className}`}>
      {items.map((i) => (
        <a key={i.href} href={i.href} className={base} rel="noopener">
          {i.icon}
          <span className="leading-tight">
            <span className="block text-[11px] text-ink-2">{i.small}</span>
            <span className="block text-[17px] font-semibold">{i.big}</span>
          </span>
        </a>
      ))}
    </div>
  );
}
