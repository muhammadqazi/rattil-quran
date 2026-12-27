'use client';

import { useId } from 'react';

/**
 * Rattil's own tick box (a native checkbox can't take the site's look). A button with
 * role="checkbox"; Space toggles it, and clicking the words beside it does too. With `name`, a
 * hidden input sends "1" while it's ticked.
 */
export function Checkbox({
  checked,
  onChange,
  name,
  children,
  invalid = false,
  describedBy,
  required = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  name?: string;
  children: React.ReactNode;
  invalid?: boolean;
  describedBy?: string;
  required?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      {name && checked && <input type="hidden" name={name} value="1" />}
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        aria-describedby={describedBy}
        onClick={() => onChange(!checked)}
        className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border transition-colors ${
          checked ? 'border-accent bg-accent text-on-accent' : invalid ? 'border-alert bg-transparent' : 'border-ink-3 bg-transparent hover:border-ink-2'
        }`}>
        <svg viewBox="0 0 24 24" className={`size-4 transition-opacity ${checked ? 'opacity-100' : 'opacity-0'}`} fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
          <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <span id={`${id}-label`} onClick={() => onChange(!checked)} className="cursor-pointer text-[15px] leading-relaxed text-ink-2 select-none">
        {children}
      </span>
    </div>
  );
}
