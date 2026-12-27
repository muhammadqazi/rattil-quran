'use client';

import { useId, useRef, useState } from 'react';

import type { Option } from './select';

/**
 * Rattil's own radio group: buttons with role="radio" inside role="radiogroup". Arrow keys move and
 * choose (the usual radio behaviour), only the chosen one is in the tab order. With `name`, a hidden
 * input sends the chosen value with the form.
 */
export function RadioGroup<T extends string>({
  label,
  options,
  value,
  defaultValue,
  onChange,
  name,
  className = '',
}: {
  label: string;
  options: Option<T>[];
  value?: T;
  defaultValue?: T;
  onChange?: (value: T) => void;
  name?: string;
  className?: string;
}) {
  const [own, setOwn] = useState<T>(defaultValue ?? options[0].value);
  const current = value ?? own;
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const choose = (i: number) => {
    const v = options[i].value;
    setOwn(v);
    onChange?.(v);
    refs.current[i]?.focus();
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const fwd = ['ArrowDown', rtl ? 'ArrowLeft' : 'ArrowRight'];
    const back = ['ArrowUp', rtl ? 'ArrowRight' : 'ArrowLeft'];
    if (fwd.includes(e.key)) choose((i + 1) % options.length);
    else if (back.includes(e.key)) choose((i - 1 + options.length) % options.length);
    else return;
    e.preventDefault();
  };
  return (
    <div className={`ui-field ${className}`}>
      <span id={`${id}-label`} className="ui-label">
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={`${id}-label`} className="ui-radios">
        {name && <input type="hidden" name={name} value={current} />}
        {options.map((o, i) => {
          const on = o.value === current;
          return (
            <button
              key={o.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => choose(i)}
              onKeyDown={(e) => onKey(e, i)}
              className="ui-radio">
              <span className="ui-radio-dot" aria-hidden />
              <span className="ui-check-text">
                <span>{o.label}</span>
                {o.hint && <span className="ui-check-hint">{o.hint}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
