'use client';

import { useEffect, useRef } from 'react';

/**
 * The band ribbon behind the hero: seven grey bands with a fine silk weave that slowly sway together
 * (after ClassNest's ribbon). Light bands on the dark site, dark bands on the light one: the colours
 * are the --rb-* variables in globals.css. Decorative only. It stops when off screen or when the tab
 * is hidden, and stays still for readers who ask for reduced motion.
 */
const BANDS: [number, number, string][] = [
  [0, 150, 'a'],
  [120, 120, 'b'],
  [225, 105, 'c'],
  [320, 90, 'd'],
  [400, 80, 'e'],
  [470, 70, 'f'],
  [530, 60, 'g'],
];

const W = 600;
const H = 1000;
const SCALE = 0.6;
const LOOP = 18;
const FRAMES = 12;
const n = (v: number) => Math.round(v * 10) / 10;

/** One band's curve: runs top to bottom, each band keeping to its own side so they never cross. */
const path = (dx: number, p: number) => {
  const o = dx * 0.26;
  return (
    `M ${n(W * 0.6 + o + 24 * Math.sin(p))} -140 ` +
    `C ${n(W * 0.35 + o + 50 * Math.cos(p + 0.7))} ${n(H * 0.25 + 36 * Math.sin(p + 1.4))}, ` +
    `${n(W * 1.15 + o + 40 * Math.sin(p + 0.4))} ${n(H * 0.5 + 44 * Math.cos(p + 0.9))}, ` +
    `${n(W * 0.85 + o + 20 * Math.cos(p + 2))} ${H + 140}`
  );
};
const loop = (dx: number) => Array.from({ length: FRAMES + 1 }, (_, i) => path(dx, (i / FRAMES) * Math.PI * 2)).join(';');

export function Ribbon({ id, className = '' }: { id: string; className?: string }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let onScreen = true;
    const apply = () => (reduce.matches || !onScreen || document.hidden ? svg.pauseAnimations() : svg.unpauseAnimations());
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      apply();
    });
    io.observe(svg);
    reduce.addEventListener('change', apply);
    document.addEventListener('visibilitychange', apply);
    apply();
    return () => {
      io.disconnect();
      reduce.removeEventListener('change', apply);
      document.removeEventListener('visibilitychange', apply);
    };
  }, []);

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      className={`ribbon-in block size-full rtl:-scale-x-100 ${className}`}
      aria-hidden
      focusable="false">
      <defs>
        {BANDS.map(([, , g], i) => (
          <linearGradient key={g} id={`${id}-${g}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: `var(--rb-${g}0)` }} />
            <stop offset="1" style={{ stopColor: `var(--rb-${g}1)` }} />
            <animateTransform
              attributeName="gradientTransform"
              type="rotate"
              values="0 .5 .5;40 .5 .5;0 .5 .5;-30 .5 .5;0 .5 .5"
              dur={`${LOOP * 0.75}s`}
              begin={`-${i * 1.3}s`}
              repeatCount="indefinite"
            />
          </linearGradient>
        ))}
        <pattern id={`${id}-silk`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
          <path d="M0 0V7" style={{ stroke: 'var(--rb-silk)' }} strokeOpacity="0.14" strokeWidth="1.2" />
        </pattern>
      </defs>
      {BANDS.map(([dx, sw, g]) => (
        <g key={dx}>
          {[`url(#${id}-${g})`, `url(#${id}-silk)`].map((stroke) => (
            <path key={stroke} d={path(dx, 0)} stroke={stroke} strokeWidth={sw * SCALE} strokeLinecap="round" fill="none">
              <animate attributeName="d" dur={`${LOOP}s`} repeatCount="indefinite" values={loop(dx)} />
            </path>
          ))}
        </g>
      ))}
    </svg>
  );
}
