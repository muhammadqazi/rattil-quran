import { LogoStrokes, LogoViewBox } from '@/lib/logo';

/** رتّل in Marhey Bold, drawn from the app's own outlines (lib/logo.ts), in the text colour. */
export function Logo({ size = 22, className = '' }: { size?: number; className?: string }) {
  const width = Math.round((size * LogoViewBox.width) / LogoViewBox.height);
  return (
    <svg
      width={width}
      height={size}
      viewBox={`0 0 ${LogoViewBox.width} ${LogoViewBox.height}`}
      fill="currentColor"
      className={`shrink-0 ${className}`}
      aria-hidden>
      {LogoStrokes.map((s, i) => (
        <path key={i} d={s.d} />
      ))}
    </svg>
  );
}
