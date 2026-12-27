import Image from 'next/image';
import type { ReactNode } from 'react';

/**
 * Pieces for the showcase sections: screens from the design (public/showcase, rendered from the
 * design boards), cards lifted out of them, and a plain browser window. Each PNG has a smaller WebP
 * beside it, served as is (the image resizer doesn't run on Cloudflare). With a light version, the
 * light one shows on the light site and the dark one on the dark site; only the shown one loads.
 * Nothing floats or bobs: the pieces only rise in once with <Reveal>, and not at all with reduced motion.
 */
export const SHOWCASE = {
  'widgets-home': [1170, 2532],
  'widget-prayer': [510, 510],
  'widget-verse': [1092, 510],
  'widget-live': [1092, 285],
  'widget-island': [750, 111],
  'ext-popup': [1140, 1800],
  'ext-reader': [2400, 1800],
} as const;
export type ShowcaseName = keyof typeof SHOWCASE;

/** The soft shadow under a lifted piece. */
export const lift = 'shadow-[0_24px_44px_-18px_rgba(0,0,0,0.5)]';

/** A screen or widget from public/showcase at its own aspect ratio; `light` adds the light-theme twin. */
export function ShowcaseImage({ name, light, alt, className = '' }: { name: ShowcaseName; light?: boolean; alt: string; className?: string }) {
  const [w, h] = SHOWCASE[name];
  const img = (file: string, cls: string) => (
    <Image src={`/showcase/${file}.webp`} unoptimized alt={alt} width={w} height={h} loading="lazy" className={`block h-auto w-full ${cls}`} />
  );
  return (
    <div className={className}>
      {light ? (
        <>
          {img(`${name}-light`, 'dark:hidden')}
          {img(name, 'hidden dark:block')}
        </>
      ) : (
        img(name, '')
      )}
    </div>
  );
}

/** A small card lifted out of a screen: an icon, a line and an optional second line. Decorative: the section's text says the same. */
export function PopChip({ icon, title, sub, className = '' }: { icon: ReactNode; title: string; sub?: string; className?: string }) {
  return (
    <div aria-hidden className={`flex items-center gap-3 rounded-[18px] border border-hairline bg-page py-2.5 ps-2.5 pe-4 ${lift} ${className}`}>
      <span className="grid size-9 shrink-0 place-items-center rounded-[11px] bg-ink text-page">{icon}</span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[14px] font-semibold leading-tight text-ink">{title}</span>
        {sub ? <span className="truncate text-[12px] font-medium text-ink-2">{sub}</span> : null}
      </span>
    </div>
  );
}

/** A plain browser window around a screen: three dots, a tab title, and whatever sits at the end of the toolbar. */
export function BrowserFrame({ title, toolbar, children, className = '' }: { title: string; toolbar?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[16px] border border-hairline bg-card shadow-[0_40px_80px_-36px_rgba(0,0,0,0.5)] ${className}`}>
      <div className="flex h-10 items-center gap-1.5 border-b border-hairline px-3.5" aria-hidden>
        <span className="size-2.5 rounded-full bg-hairline" />
        <span className="size-2.5 rounded-full bg-hairline" />
        <span className="size-2.5 rounded-full bg-hairline" />
        <span className="ms-4 h-6 min-w-0 flex-1 truncate rounded-md bg-page px-3 text-[11px] leading-6 text-ink-2">{title}</span>
        {toolbar}
      </div>
      {children}
    </div>
  );
}
