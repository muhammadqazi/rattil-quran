'use client';

import { useId, useState } from 'react';

import { Icon } from './icon';

/**
 * A section that opens and closes (instead of the browser's <details>, which can't take the site's
 * look): a button with aria-expanded and the panel it controls. `bare` draws the button as a quiet
 * text link (for "Show" in a table) instead of a framed row.
 */
export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  bare = false,
  className = '',
}: {
  summary: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  bare?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={`${bare ? 'ui-disc-bare' : 'ui-disc'} ${className}`} data-open={open || undefined}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="ui-disc-btn">
        <span className="flex-1 text-start">{summary}</span>
        <Icon name="chevron" size={16} className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={id} hidden={!open} className="ui-disc-panel">
        {children}
      </div>
    </div>
  );
}
