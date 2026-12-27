'use client';

import { useRef } from 'react';

/** A seek bar drawn in the site's colours: drag or tap anywhere; arrow keys move 5 seconds. */
export function SeekBar({ value, max, onSeek, label }: { value: number; max: number; onSeek: (v: number) => void; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const fraction = max > 0 ? Math.min(1, value / max) : 0;

  const at = (clientX: number) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || !max) return;
    onSeek(Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * max);
  };

  return (
    <div
      ref={track}
      role="slider"
      tabIndex={max ? 0 : -1}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      aria-disabled={!max}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        at(e.clientX);
      }}
      onPointerMove={(e) => e.buttons === 1 && at(e.clientX)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') onSeek(Math.min(max, value + 5));
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') onSeek(Math.max(0, value - 5));
        else return;
        e.preventDefault();
      }}
      // Time runs left to right in every language, as on any media player.
      dir="ltr"
      className="group relative flex h-6 cursor-pointer touch-none items-center">
      <div className="h-[3px] w-full overflow-hidden rounded-full bg-hairline">
        <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${fraction})` }} />
      </div>
      <div
        className="absolute size-3.5 -translate-x-1/2 rounded-full bg-accent shadow-[0_0_0_4px_var(--wash)] transition-transform duration-150 group-active:scale-125"
        style={{ left: `${fraction * 100}%` }}
        aria-hidden
      />
    </div>
  );
}
