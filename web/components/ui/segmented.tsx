'use client';

import { useRef } from 'react';

export type Segment<T extends string> = { value: T; label: string };

/**
 * A row of mutually exclusive choices in one pill (a radio group): arrows move and choose, as in
 * a native radio group. With `name`, a hidden input sends the choice in a form.
 */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  name,
  className = '',
  size = 'md',
}: {
  value: T;
  options: Segment<T>[];
  onChange: (value: T) => void;
  label: string;
  name?: string;
  className?: string;
  size?: 'sm' | 'md';
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const move = (i: number) => {
    const next = (i + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  const at = options.findIndex((o) => o.value === value);
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex rounded-full border border-hairline p-[3px] ${className}`}>
      {name && <input type="hidden" name={name} value={value} />}
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (at < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
              const fwd = rtl ? 'ArrowLeft' : 'ArrowRight';
              const back = rtl ? 'ArrowRight' : 'ArrowLeft';
              if (e.key === fwd || e.key === 'ArrowDown') move(i + 1);
              else if (e.key === back || e.key === 'ArrowUp') move(i - 1);
              else return;
              e.preventDefault();
            }}
            className={`flex-1 whitespace-nowrap rounded-full px-4 font-medium transition-colors ${size === 'sm' ? 'h-8 text-[13px]' : 'h-9 text-[14px]'} ${
              on ? 'bg-accent text-on-accent' : 'text-ink-2 hover:text-ink'
            }`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
