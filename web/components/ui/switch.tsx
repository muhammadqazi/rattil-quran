'use client';

import { useId } from 'react';

/**
 * An on/off switch (role=switch). Space or Enter flips it; clicking the words beside it does too.
 * With `name`, a hidden input sends "1" while it is on.
 */
export function Switch({ checked, onChange, children, name, disabled = false }: { checked: boolean; onChange: (on: boolean) => void; children: React.ReactNode; name?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-4">
      {name && checked && <input type="hidden" name={name} value="1" />}
      <span id={`${id}-label`} onClick={() => !disabled && onChange(!checked)} className="cursor-pointer select-none text-[15px] text-ink">
        {children}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors disabled:opacity-50 ${checked ? 'border-accent bg-accent' : 'border-hairline bg-surface-2'}`}>
        <span
          aria-hidden
          className={`absolute top-1/2 size-5 -translate-y-1/2 rounded-full transition-[inset-inline-start,background-color] duration-200 ${checked ? 'start-[calc(100%-24px)] bg-on-accent' : 'start-[3px] bg-ink-2'}`}
        />
      </button>
    </div>
  );
}
