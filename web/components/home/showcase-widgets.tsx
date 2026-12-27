import { Phone } from '@/components/landing/phone';
import { ShowcaseImage, lift } from '@/components/landing/popout';
import { Band, Checks, Eyebrow, TwoTone } from '@/components/ui/layout';
import { Reveal } from '@/components/ui/reveal';
import type { Dict } from '@/lib/i18n/dictionaries/en';

/**
 * The widgets: the iPhone Home Screen from the design, with the widgets lifted out of it (the small
 * next prayer, the verse of the day, the Lock Screen Live Activity and the Dynamic Island). The stage
 * is drawn at 560 × 660 and zoomed down on small screens, so nothing reflows or spills sideways.
 */
export function ShowcaseWidgets({ s }: { s: Dict['site']['home'] }) {
  const w = s.widgets;
  return (
    <Band labelledBy="widgets-title">
      <div className="grid items-center gap-14 lg:grid-cols-[1fr_560px] lg:gap-16">
        <Reveal>
          <Eyebrow>{w.eyebrow}</Eyebrow>
          <TwoTone id="widgets-title" lead={w.title} rest={w.rest} />
          <p className="mt-6 max-w-[520px] text-[17px] leading-[28px] text-ink-2">{w.body}</p>
          <Checks items={w.points} className="mt-8 max-w-[520px] text-ink-2" />
          <p className="mt-8 max-w-[520px] border-t border-divider pt-6 text-[15px] leading-[23px] text-ink-2">{w.android}</p>
        </Reveal>

        {/* 560 × 660 stage; 0.6 of that (336 px) on phones. dir=ltr: it is a picture of a screen. */}
        <div dir="ltr" className="relative mx-auto h-[660px] w-[560px] max-sm:[zoom:0.6]">
          <Reveal className="absolute left-[140px] top-[24px]">
            <Phone src="/showcase/widgets-home.png" lightSrc="/showcase/widgets-home-light.png" alt={w.alt.phone} width="w-[280px]" className="-rotate-[3deg]" />
          </Reveal>

          {/* The Dynamic Island, rising out of the top of the phone */}
          <Reveal delay={120} className="absolute left-[290px] top-0">
            <ShowcaseImage name="widget-island" alt={w.alt.island} className={`w-[250px] rotate-[4deg] rounded-full ring-1 ring-black/5 dark:ring-white/25 ${lift}`} />
          </Reveal>

          {/* The small next prayer widget, out of the left edge */}
          <Reveal delay={180} className="absolute left-0 top-[200px]">
            <ShowcaseImage name="widget-prayer" light alt={w.alt.prayer} className={`w-[170px] -rotate-[7deg] overflow-hidden rounded-[22px] ring-1 ring-black/5 dark:ring-white/25 ${lift}`} />
          </Reveal>

          {/* The verse of the day, out of the right edge */}
          <Reveal delay={240} className="absolute right-0 top-[360px]">
            <ShowcaseImage name="widget-verse" light alt={w.alt.verse} className={`w-[310px] rotate-[4deg] overflow-hidden rounded-[19px] ring-1 ring-black/5 dark:ring-white/25 ${lift}`} />
          </Reveal>

          {/* The Lock Screen Live Activity, along the bottom */}
          <Reveal delay={300} className="absolute bottom-[18px] left-[18px]">
            <ShowcaseImage name="widget-live" alt={w.alt.live} className={`w-[330px] -rotate-[3deg] overflow-hidden rounded-[22px] ring-1 ring-black/5 dark:ring-white/25 ${lift}`} />
          </Reveal>
        </div>
      </div>
    </Band>
  );
}
