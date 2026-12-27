'use client';

import { en, type Dict } from '@/lib/i18n/dictionaries/en';
import { fmt } from '@/lib/i18n/fmt';

import { useState } from 'react';

import { useStored, writeStored } from '@/lib/client-stores';

const ROUNDS = [
  { ar: 'سُبْحَانَ ٱللَّٰهِ', en: 'SubhanAllah', meaning: 'subhanallah' },
  { ar: 'ٱلْحَمْدُ لِلَّٰهِ', en: 'Alhamdulillah', meaning: 'alhamdulillah' },
  { ar: 'ٱللَّٰهُ أَكْبَرُ', en: 'Allahu Akbar', meaning: 'allahuakbar' },
] as const;
const BEADS = 33;
// Rounded so server and browser produce identical markup (Math.cos differs in the last digits).
const POS = Array.from({ length: BEADS }, (_, i) => {
  const a = (i / BEADS) * Math.PI * 2 - Math.PI / 2;
  return { x: Math.round((100 + 88 * Math.cos(a)) * 100) / 100, y: Math.round((100 + 88 * Math.sin(a)) * 100) / 100 };
});

/** A tasbih you can count on: tap the centre, the beads fill, and the dhikr moves on after 33. */
export function Tasbih({ storageKey, t }: { storageKey?: string; t?: Dict['home']['demo'] }) {
  const w = t ?? en.home.demo;
  // On the tool page the count and lifetime total are remembered in this browser.
  const stored = useStored<{ count: number; total: number }>(storageKey);
  const [local, setLocal] = useState({ count: 0, total: 0 });
  const state = storageKey ? (stored ?? { count: 0, total: 0 }) : local;
  const { count, total } = state;
  const update = (next: { count: number; total: number }) => (storageKey ? writeStored(storageKey, next) : setLocal(next));
  const round = Math.floor(count / BEADS) % ROUNDS.length;
  const inRound = count % BEADS;
  const done = count > 0 && count % (BEADS * ROUNDS.length) === 0;
  const phrase = ROUNDS[done ? ROUNDS.length - 1 : round];
  const filled = done ? BEADS : inRound;

  const tap = () => {
    update({ count: count + 1, total: total + 1 });
    if ('vibrate' in navigator) navigator.vibrate?.((count + 1) % BEADS === 0 ? 30 : 8);
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative size-[min(78vw,320px)]">
        <svg viewBox="0 0 200 200" className="absolute inset-0 size-full" aria-hidden>
          {POS.map(({ x, y }, i) => {
            const on = i < filled;
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={on ? 5.2 : 4.2}
                className={on ? 'fill-accent' : 'fill-surface-2'}
                style={{ transition: 'r 150ms ease-out, fill 150ms ease-out' }}
              />
            );
          })}
        </svg>
        <button
          type="button"
          onClick={tap}
          aria-label={fmt(w.count, { phrase: phrase.en, n: count })}
          className="absolute inset-[18%] grid place-items-center rounded-full bg-card text-center shadow-[inset_0_0_0_1px_var(--hairline)] transition-transform duration-100 active:scale-[0.97]">
          <span>
            <span lang="ar" dir="rtl" className="quran block text-[clamp(22px,6vw,28px)] leading-snug text-ink">
              {phrase.ar}
            </span>
            <span className="mt-1 block text-[34px] font-semibold tabular-nums leading-none text-accent">{done ? '✓' : inRound}</span>
          </span>
        </button>
      </div>
      <p className="mt-6 text-[15px] text-ink-2" aria-live="polite">
        {done ? w.tasbihDone : `${phrase.en}, ${w[phrase.meaning]}`}
      </p>
      {storageKey && total > 0 && <p className="mt-1 text-[13px] tabular-nums text-ink-3">{total.toLocaleString('en-US')} in all</p>}
      {count > 0 && (
        <button type="button" onClick={() => update({ count: 0, total })} className="mt-2 text-[14px] text-ink-3 underline underline-offset-4 hover:text-accent">
          Start over
        </button>
      )}
    </div>
  );
}
