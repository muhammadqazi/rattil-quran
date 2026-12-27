import { useId } from 'react';

/**
 * The grey ribbon from the design boards (after ClassNest's band ribbon): seven bands from white to
 * near black, each with a fine silk hatch. Decoration only. Fills its box from the inline end.
 */
const BANDS = [
  { d: 'M 360 -140 C 248.2 285.5, 705.6 527.4, 501.7 1140', w: 90, from: '#FFFFFF', to: '#E4E4E4' },
  { d: 'M 399.1 -140 C 266.7 285.5, 748.1 514.5, 527.3 1140', w: 72, from: '#E4E4E4', to: '#B8B8B8' },
  { d: 'M 432.6 -140 C 280.4 282.3, 782.8 501.8, 551.1 1140', w: 63, from: '#9A9A9A', to: '#5A5A5A' },
  { d: 'M 461.9 -140 C 291.9 276.9, 811.7 490.2, 573.8 1140', w: 54, from: '#3A3A3A', to: '#121212' },
  { d: 'M 485.6 -140 C 301.7 271, 833.9 480.9, 594 1140', w: 48, from: '#1C1C1C', to: '#303030' },
  { d: 'M 505.4 -140 C 310.7 264.9, 851.8 473.5, 612.5 1140', w: 42, from: '#C8C8C8', to: '#F2F2F2' },
  { d: 'M 521.7 -140 C 319 259.2, 865.9 468, 629 1140', w: 36, from: '#FFFFFF', to: '#D6D6D6' },
];

export function Ribbon({ className = '' }: { className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg viewBox="0 0 600 1000" preserveAspectRatio="xMidYMid slice" className={`ribbon ${className}`} aria-hidden focusable="false">
      <defs>
        {BANDS.map((b, i) => (
          <linearGradient key={i} id={`${id}-g${i}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={b.from} />
            <stop offset="1" stopColor={b.to} />
          </linearGradient>
        ))}
        <pattern id={`${id}-silk`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
          <path d="M0 0V7" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1.2" />
        </pattern>
      </defs>
      {BANDS.map((b, i) => (
        <g key={i}>
          <path d={b.d} stroke={`url(#${id}-g${i})`} strokeWidth={b.w} strokeLinecap="round" fill="none" />
          <path d={b.d} stroke={`url(#${id}-silk)`} strokeWidth={b.w} strokeLinecap="round" fill="none" />
        </g>
      ))}
    </svg>
  );
}
