/** ۞ The Rub el Hizb, the star that marks each quarter-hizb in the mushaf. The site's only ornament. */
export function RubElHizb({ className, strokeWidth = 1 }: { className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 100 100" className={className} fill="none" stroke="currentColor" strokeWidth={strokeWidth} aria-hidden>
      <rect x="21" y="21" width="58" height="58" />
      <rect x="21" y="21" width="58" height="58" transform="rotate(45 50 50)" />
      <circle cx="50" cy="50" r="17" />
    </svg>
  );
}
