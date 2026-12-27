/** Small line icons used across the site, drawn at 24×24 in the text colour. Decorative: hidden from screen readers. */
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
type P = { className?: string };

/** Points forward in the reading direction (flips in Arabic and Urdu). */
export const ArrowIcon = ({ className = 'size-4' }: P) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 rtl:-scale-x-100 ${className}`} aria-hidden {...stroke}>
    <path d="M5 12h14m-6-6 6 6-6 6" />
  </svg>
);
export const CheckIcon = ({ className = 'size-4' }: P) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden {...stroke} strokeWidth={2.2}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
export const ChevronIcon = ({ className = 'size-4' }: P) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden {...stroke}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);
export const CloseIcon = ({ className = 'size-4' }: P) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden {...stroke}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const InfoIcon = ({ className = 'size-4' }: P) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.5M12 7.5v.01" />
  </svg>
);
export const WarnIcon = ({ className = 'size-4' }: P) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5.5M12 16.5v.01" />
  </svg>
);
export const GlobeIcon = ({ className = 'size-4' }: P) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden {...stroke}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
  </svg>
);
