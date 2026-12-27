'use client';

import { useRef } from 'react';

/**
 * A segmented control: a row of pills where one is chosen (filled). role="tablist" when it switches
 * panels (`controls` gives each tab's panel id), otherwise a group of pressed buttons. Arrow keys move
 * in reading order, so they follow the row on Arabic pages too.
 */
export function Segmented<T extends string>({
  label,
  items,
  value,
  onChange,
  controls,
  size = 'md',
  className = '',
}: {
  label: string;
  items: { value: T; label: string; id?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** The id of the panel these tabs switch; makes this a tablist. */
  controls?: string;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, items.findIndex((i) => i.value === value));
  const onKey = (e: React.KeyboardEvent) => {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const [fwd, back] = rtl ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    const last = items.length - 1;
    let next = current;
    if (e.key === fwd) next = current === last ? 0 : current + 1;
    else if (e.key === back) next = current === 0 ? last : current - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    else return;
    e.preventDefault();
    onChange(items[next].value);
    refs.current[next]?.focus();
  };
  const tabs = Boolean(controls);
  return (
    <div role={tabs ? 'tablist' : 'group'} aria-label={label} onKeyDown={onKey} className={`ui-seg${size === 'sm' ? ' ui-seg-sm' : ''} ${className}`}>
      {items.map((it, i) => {
        const on = i === current;
        return (
          <button
            key={it.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            id={it.id}
            role={tabs ? 'tab' : undefined}
            aria-selected={tabs ? on : undefined}
            aria-pressed={tabs ? undefined : on}
            aria-controls={controls}
            tabIndex={tabs && !on ? -1 : 0}
            onClick={() => onChange(it.value)}>
            {it.label}
          </button>
        );
      })}
    </div>
  );
}
