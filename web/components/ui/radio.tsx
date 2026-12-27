'use client';

import { useId, useRef } from 'react';

export type RadioOption<T extends string> = { value: T; label: string; hint?: string };

/**
 * Rattil's own radio buttons, stacked (for side-by-side choices use Segmented). role=radiogroup with
 * roving focus: arrows move and choose. With `name`, a hidden input sends the choice in a form.
 */
export function RadioGroup<T extends string>({ value, options, onChange, label, name, invalid = false }: { value: T; options: RadioOption<T>[]; onChange: (v: T) => void; label: string; name?: string; invalid?: boolean }) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = options.findIndex((o) => o.value === value);
  const move = (i: number) => {
    const next = (i + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} aria-invalid={invalid || undefined} className="flex flex-col gap-2">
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
            aria-describedby={o.hint ? `${id}-${i}` : undefined}
            tabIndex={on || (at < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowRight') move(i + 1);
              else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') move(i - 1);
              else return;
              e.preventDefault();
            }}
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-start transition-colors ${on ? 'border-ink' : invalid ? 'border-alert' : 'border-hairline hover:border-ink-3'}`}>
            <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${on ? 'border-accent' : 'border-ink-3'}`} aria-hidden>
              <span className={`size-2.5 rounded-full bg-accent transition-transform ${on ? 'scale-100' : 'scale-0'}`} />
            </span>
            <span>
              <span className="block text-[15px] text-ink">{o.label}</span>
              {o.hint && (
                <span id={`${id}-${i}`} className="block text-[13px] text-ink-2">
                  {o.hint}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
