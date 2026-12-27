'use client';

/**
 * A number chosen with − and +, in place of the browser's number field. `text` replaces the shown
 * "{value} {unit}" (a translated, plural-aware form), and `fewer` / `more` name the buttons.
 */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 999,
  label,
  unit,
  text,
  fewer,
  more,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
  unit?: string;
  text?: string;
  fewer?: string;
  more?: string;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  const btn = 'grid size-9 place-items-center rounded-full text-[18px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-30';
  return (
    <div role="group" aria-label={label} className="inline-flex h-11 items-center gap-1 rounded-full border border-hairline bg-page px-1">
      <button type="button" className={btn} onClick={() => set(value - 1)} disabled={value <= min} aria-label={fewer ?? `Fewer ${unit ?? ''}`.trim()}>
        −
      </button>
      <span className="min-w-[4.5rem] text-center text-[15px] font-medium tabular-nums text-ink" aria-live="polite">
        {text ?? `${value} ${unit ?? ''}`.trim()}
      </span>
      <button type="button" className={btn} onClick={() => set(value + 1)} disabled={value >= max} aria-label={more ?? `More ${unit ?? ''}`.trim()}>
        +
      </button>
    </div>
  );
}
