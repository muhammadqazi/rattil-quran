'use client';

import { useId, useState, type ReactElement, type ReactNode } from 'react';
import { cloneElement } from 'react';

/**
 * A short label shown on hover and keyboard focus, tied to its control by aria-describedby. Escape
 * hides it. Use for icon buttons; never put anything needed only here.
 */
export function Tooltip({ text, children, side = 'top' }: { text: ReactNode; children: ReactElement<Record<string, unknown>>; side?: 'top' | 'bottom' }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      {cloneElement(children, { 'aria-describedby': id })}
      <span
        id={id}
        role="tooltip"
        className={`pointer-events-none absolute start-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-lg border border-hairline bg-surface-2 px-2.5 py-1.5 text-[12px] text-ink transition-opacity duration-150 rtl:translate-x-1/2 ${
          side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
        } ${open ? 'opacity-100' : 'opacity-0'}`}>
        {text}
      </span>
    </span>
  );
}
