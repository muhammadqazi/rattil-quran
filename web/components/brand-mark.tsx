import { LogoStrokes, LogoViewBox } from '@/lib/logo';

/**
 * The Rattil logo: رتّل in Marhey Bold, drawn from the same outlines as the app (lib/logo.ts, copied
 * from src/constants/logo.ts by scripts/sync-logo.mjs). It takes the text colour, so it is black on
 * the light site and white on the dark one. Size it with a height class (e.g. h-8); the width follows.
 * This is the only place the site draws its logo: change the mark here and it changes everywhere.
 */
export function BrandMark({ className = 'h-8', title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox={`0 0 ${LogoViewBox.width} ${LogoViewBox.height}`}
      className={`block w-auto shrink-0 ${className}`}
      fill="currentColor"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false">
      {LogoStrokes.map((s) => (
        <path key={s.d.slice(0, 24)} d={s.d} />
      ))}
    </svg>
  );
}
