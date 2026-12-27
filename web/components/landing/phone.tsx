import Image from 'next/image';

/**
 * An app screen in a simple phone frame. The screens are 1170 × 2532 (an iPhone at 3×) and come from
 * the app's design, so the copy around them calls them screens, not screenshots. With `lightSrc`, the
 * light-theme screen shows on the light site and `src` on the dark one (the other is display:none).
 * `eager` (the hero, the page's largest image): the default light screen loads at once with high
 * priority; the dark twin stays lazy, so a browser fetches it only when the dark theme shows it.
 * Without `eager` both are lazy. Each PNG has a 600 px WebP beside it, served as is: the image
 * resizer doesn't run on Cloudflare.
 */
const W = 1170;
const H = 2532;
const webp = (s: string) => s.replace(/\.png$/, '.webp');
export function Phone({ src, lightSrc, alt, eager, className = '', width = 'w-[min(300px,72vw)]' }: { src: string; lightSrc?: string; alt: string; eager?: boolean; className?: string; width?: string }) {
  const image = (s: string, cls: string, first: boolean) => (
    <Image
      src={webp(s)}
      unoptimized
      alt={alt}
      width={W}
      height={H}
      loading={eager && first ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      className={`absolute inset-0 size-full object-cover ${cls}`}
    />
  );
  return (
    <div className={`${width} shrink-0 rounded-[46px] bg-[#1c1c1c] p-[9px] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.45)] ring-1 ring-black/10 dark:ring-white/10 ${className}`}>
      <div className="relative aspect-[1170/2532] overflow-hidden rounded-[38px] bg-black">
        {lightSrc ? (
          <>
            {image(lightSrc, 'dark:hidden', true)}
            {image(src, 'hidden dark:block', false)}
          </>
        ) : (
          image(src, '', true)
        )}
      </div>
    </div>
  );
}
