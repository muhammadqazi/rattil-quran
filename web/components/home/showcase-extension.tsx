import { BrandMark } from '@/components/brand-mark';
import { BrowserFrame, PopChip, ShowcaseImage, lift } from '@/components/landing/popout';
import { buttonClass } from '@/components/ui/button';
import { ArrowIcon } from '@/components/ui/icons';
import { Band, Checks, Eyebrow, TwoTone } from '@/components/ui/layout';
import { Reveal } from '@/components/ui/reveal';
import type { Dict } from '@/lib/i18n/dictionaries/en';
import { SITE } from '@/lib/site';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const ClockIcon = () => (
  <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden {...stroke}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);
const BookIcon = () => (
  <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden {...stroke}>
    <path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5m0-13c2-1.5 5-2 8-1.5v13c-3-.5-6 0-8 1.5m0-13v13" />
  </svg>
);
const NoteIcon = () => (
  <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden {...stroke}>
    <path d="M5 5h14v10H10l-5 4V5Zm4 4h6M9 12h4" />
  </svg>
);

/**
 * The Chrome extension: its reader in a browser window, with the toolbar popup coming out of the
 * top-right corner under the Rattil icon, whose badge counts down to the next prayer (black with white
 * figures, as background.ts sets it). The stage is drawn at 600 × 540 and zoomed down on small screens.
 */
export function ShowcaseExtension({ s, cta }: { s: Dict['site']['home']; cta: string }) {
  const e = s.extension;
  // The toolbar icon with its badge, at the end of the window's toolbar.
  const toolbarIcon = (
    <span className="relative ms-3 me-2 grid size-7 place-items-center rounded-md text-ink">
      <BrandMark className="h-[15px]" />
      <span className="absolute -bottom-1.5 -end-2.5 rounded-[5px] bg-[#000] px-1 text-[10px] font-semibold leading-[14px] text-white ring-1 ring-white/30">{e.badge}</span>
    </span>
  );
  return (
    <Band labelledBy="extension-title">
      <div className="grid items-center gap-14 lg:grid-cols-[600px_1fr] lg:gap-16">
        {/* 600 × 540 stage; 0.56 of that (336 px) on phones. dir=ltr: it is a picture of a browser. */}
        <div dir="ltr" className="relative mx-auto h-[540px] w-[600px] max-sm:[zoom:0.56] sm:max-md:[zoom:0.92] max-lg:order-2">
          <Reveal className="absolute left-0 top-[48px] w-[540px]">
            <BrowserFrame title={e.tab} toolbar={toolbarIcon}>
              <ShowcaseImage name="ext-reader" alt={e.alt.reader} />
            </BrowserFrame>
          </Reveal>

          {/* The toolbar popup, coming out under the icon */}
          <Reveal delay={140} className="absolute right-[6px] top-[100px]">
            <ShowcaseImage name="ext-popup" light alt={e.alt.popup} className={`w-[214px] rotate-[3deg] overflow-hidden rounded-[14px] ring-1 ring-black/10 dark:ring-white/25 ${lift}`} />
          </Reveal>

          {/* The badge, called out above the toolbar */}
          <Reveal delay={200} className="absolute right-[150px] top-0">
            <PopChip icon={<ClockIcon />} title={e.chipBadge} sub={e.chipBadgeSub} className="-rotate-[3deg]" />
          </Reveal>

          <Reveal delay={260} className="absolute bottom-[54px] left-[-8px]">
            <PopChip icon={<NoteIcon />} title={e.chipTafsir} sub={e.chipTafsirSub} className="-rotate-[3deg]" />
          </Reveal>

          <Reveal delay={320} className="absolute bottom-0 right-[90px]">
            <PopChip icon={<BookIcon />} title={e.chipHadith} sub={e.chipHadithSub} className="rotate-[2deg]" />
          </Reveal>
        </div>

        <Reveal>
          <Eyebrow>{e.eyebrow}</Eyebrow>
          <TwoTone id="extension-title" lead={e.title} rest={e.rest} />
          <p className="mt-6 max-w-[520px] text-[17px] leading-[28px] text-ink-2">{e.body}</p>
          <Checks items={e.points} className="mt-8 max-w-[520px] text-ink-2" />
          <a href={SITE.chromeWebStore} rel="noopener" className={buttonClass('secondary', 'md', 'mt-9 w-fit')}>
            {cta}
            <ArrowIcon />
          </a>
        </Reveal>
      </div>
    </Band>
  );
}
