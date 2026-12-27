'use client';

// Started from the website's (web/components/ui/), restyled for this site's black-and-white boards.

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
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  name?: string;
  children: React.ReactNode;
  /** A second, smaller line under the words. */
  hint?: React.ReactNode;
  invalid?: boolean;
  describedBy?: string;
  required?: boolean;
}) {
  const id = useId();
  return (
    <div className="ui-check">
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
        data-invalid={invalid || undefined}
        className="ui-check-box">
        <svg viewBox="0 0 24 24" className={`size-3.5 transition-opacity ${checked ? 'opacity-100' : 'opacity-0'}`} fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden>
          <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <span onClick={() => onChange(!checked)} className="ui-check-text">
        <span id={`${id}-label`}>{children}</span>
        {hint && <span className="ui-check-hint">{hint}</span>}
      </span>
    </div>
  );
}
