import type { CSSProperties, ReactNode } from 'react';

/**
 * BlurIn's entrance for the hero, in CSS: it starts with the first paint. BlurIn kept the hero hidden
 * until its script had loaded and run, about four seconds on a slow phone (the page's Largest
 * Contentful Paint). Same fade, blur and delays; right-to-left pages fade without the blur.
 */
export function HeroIn({ delay = 0, distance = 0, className = '', children }: { delay?: number; distance?: number; className?: string; children: ReactNode }) {
  return (
    <div className={`hero-in ${className}`} style={{ animationDelay: `${delay}s`, '--hero-in-y': `${distance}px` } as CSSProperties}>
      {children}
    </div>
  );
}
