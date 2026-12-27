import type { ComponentProps } from 'react';

/** A small rounded tag or filter. Selected chips are filled; others are outlined. */
export const chipClass = (selected = false, extra = '') =>
  `inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-medium transition-colors ${
    selected ? 'bg-accent text-on-accent' : 'border border-hairline text-ink hover:border-ink-3'
  } ${extra}`;

/** A chip that toggles (aria-pressed), for filters. For a link, use chipClass on the link. */
export function Chip({ selected = false, className = '', ...rest }: ComponentProps<'button'> & { selected?: boolean }) {
  return <button type="button" aria-pressed={selected} className={chipClass(selected, className)} {...rest} />;
}
