import type { Dict } from '@/lib/i18n/dictionaries/en';
import { buttonClass } from '@/components/ui/button';
import { Band, Eyebrow, TwoTone } from '@/components/ui/layout';
import { SITE } from '@/lib/site';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const TabletIcon = () => (
  <svg viewBox="0 0 32 32" className="size-7" aria-hidden {...stroke}>
    <rect x="9" y="4" width="19" height="24" rx="2.5" />
    <rect x="3" y="11" width="9" height="17" rx="2" />
    <path d="M17 24.5h3" />
  </svg>
);
const MacIcon = () => (
  <svg viewBox="0 0 32 32" className="size-7" aria-hidden {...stroke}>
    <rect x="6" y="7" width="20" height="14" rx="1.8" />
    <path d="M3 25h26M13 25l.8-1.5h4.4L19 25" />
  </svg>
);
const ExtensionIcon = () => (
  <svg viewBox="0 0 32 32" className="size-7" aria-hidden {...stroke}>
    <rect x="3" y="5" width="26" height="22" rx="2.5" />
    <path d="M3 10h26" />
    <path d="M12 15h3a1.6 1.6 0 1 1 3.2 0H21v3a1.6 1.6 0 1 0 0 3.2V24h-9z" />
  </svg>
);

/**
 * "On every screen": phones and tablets, Macs with Apple silicon, and the Chrome extension, which has
 * its own way in (the Chrome Web Store). Linked from the footer as /#apps.
 */
export function Devices({ t }: { t: Dict['home'] }) {
  const cells = [
    { icon: <TabletIcon />, ...t.device.tablet },
    { icon: <MacIcon />, ...t.device.mac },
  ];
  return (
    <Band id="apps" labelledBy="apps-title">
      <Eyebrow>{t.everywhereEyebrow}</Eyebrow>
      <TwoTone id="apps-title" lead={t.everywhereTitle} />
      <ul className="mt-14 grid gap-px overflow-hidden rounded-[24px] border border-divider bg-divider md:grid-cols-3">
        {cells.map((c) => (
          <li key={c.title} className="flex flex-col gap-4 bg-page p-7">
            <span className="grid size-12 place-items-center rounded-full border border-hairline text-ink">{c.icon}</span>
            <h3 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">{c.title}</h3>
            <p className="text-[15px] leading-[23px] text-ink-2">{c.body}</p>
          </li>
        ))}
        <li className="flex flex-col gap-4 bg-page p-7">
          <span className="grid size-12 place-items-center rounded-full border border-hairline text-ink">
            <ExtensionIcon />
          </span>
          <h3 className="mt-4 text-[20px] font-semibold tracking-[-0.02em] text-ink">{t.device.chrome.title}</h3>
          <p className="text-[15px] leading-[23px] text-ink-2">{t.device.chrome.body}</p>
          <a href={SITE.chromeWebStore} rel="noopener" className={buttonClass('secondary', 'md', 'mt-auto w-fit')}>
            {t.device.chrome.cta}
          </a>
        </li>
      </ul>
    </Band>
  );
}
