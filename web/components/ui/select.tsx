'use client';

import { useEffect, useId, useRef, useState } from 'react';

export type Option<T extends string> = { value: T; label: string; hint?: string };

/**
 * Rattil's own select: a pill button that opens a menu in the site's colours (the browser's native
 * menu can't be styled). Keyboard: arrows to move, Enter/Space to choose, Escape to close, type to jump.
 * With `name`, it also submits a hidden input in forms. With `placeholder`, nothing is chosen until
 * the reader picks (the hidden input is then empty); `id`, `invalid` and `describedBy` tie it to a
 * visible <label htmlFor> and to an error shown next to it.
 */
export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
  name,
  className = '',
  align = 'start',
  placeholder,
  id: buttonId,
  invalid = false,
  describedBy,
}: {
  value: T;
  options: Option<T>[];
  onChange?: (value: T) => void;
  /** Accessible name (shown to screen readers; put a visible label beside it if needed). */
  label: string;
  name?: string;
  className?: string;
  align?: 'start' | 'end';
  /** Shown until something is chosen; `value` may then be '' (or any value not in `options`). */
  placeholder?: string;
  /** The button's id, for a visible <label htmlFor>. */
  id?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(value);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const id = useId();

  const selected = options.find((o) => o.value === (onChange ? value : current)) ?? (placeholder === undefined ? options[0] : null);

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === selected?.value)));
    setOpen(true);
  };
  const choose = (v: T) => {
    setCurrent(v);
    onChange?.(v);
    setOpen(false);
    root.current?.querySelector('button')?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', away);
    list.current?.focus();
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const onListKey = (e: React.KeyboardEvent) => {
    const last = options.length - 1;
    if (e.key === 'ArrowDown') setActive((a) => Math.min(last, a + 1));
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1));
    else if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(last);
    else if (e.key === 'Enter' || e.key === ' ') choose(options[active].value);
    else if (e.key === 'Escape' || e.key === 'Tab') {
      setOpen(false);
      if (e.key === 'Escape') root.current?.querySelector('button')?.focus();
      return;
    } else if (e.key.length === 1) {
      const now = e.timeStamp;
      typed.current = { text: (now - typed.current.at < 600 ? typed.current.text : '') + e.key.toLowerCase(), at: now };
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setActive(hit);
      return;
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className={`relative inline-block ${className}`}>
      {name && <input type="hidden" name={name} value={selected?.value ?? ''} />}
      <button
        id={buttonId}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-label={`${label}: ${selected?.label ?? placeholder}`}
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            show();
          }
        }}
        className={`flex h-11 w-full items-center gap-3 rounded-full border bg-transparent ps-4 pe-3 text-start text-[15px] text-ink transition-colors ${
          open ? 'border-accent' : invalid ? 'border-alert' : 'border-hairline hover:border-ink-3'
        }`}>
        <span className={`min-w-0 flex-1 truncate ${selected ? '' : 'text-ink-3'}`}>{selected?.label ?? placeholder}</span>
        <svg viewBox="0 0 24 24" className={`size-4 shrink-0 text-ink-3 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <ul
        ref={list}
        id={`${id}-list`}
        role="listbox"
        tabIndex={-1}
        aria-label={label}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onKeyDown={onListKey}
        className={`absolute z-50 mt-2 max-h-72 min-w-full overflow-y-auto rounded-2xl border border-hairline bg-surface-2 p-1.5 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.25)] outline-none transition-[opacity,transform] duration-150 ease-out ${
          align === 'end' ? 'end-0 origin-top-right rtl:origin-top-left' : 'start-0 origin-top-left rtl:origin-top-right'
        } ${open ? 'visible scale-100 opacity-100' : 'invisible pointer-events-none scale-[0.97] opacity-0'}`}>
        {options.map((o, i) => {
          const isSelected = o.value === selected?.value;
          return (
            <li
              key={o.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={isSelected}
              onPointerEnter={() => setActive(i)}
              onClick={() => choose(o.value)}
              className={`flex cursor-pointer items-center gap-3 whitespace-nowrap rounded-xl py-2.5 ps-3 pe-4 text-[15px] transition-colors ${
                i === active ? 'bg-page text-ink' : 'text-ink-2'
              }`}>
              <span className={`grid size-4 shrink-0 place-items-center ${isSelected ? 'text-accent' : 'text-transparent'}`} aria-hidden>
                <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className={isSelected ? "font-medium text-ink" : ""}>{o.label}</span>
              {o.hint && <span className="ms-auto ps-4 text-[13px] text-ink-3">{o.hint}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
