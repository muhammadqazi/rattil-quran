'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Cards that pin under the header one after another as you scroll (after ClassNest's): each new card
 * slides up over the last, and the card being covered shrinks back a little and fades towards the
 * page colour. The work runs only while the stack is on screen. With reduced motion the cards still
 * stack, but nothing scales or fades.
 */
export function StackCards({ cards, className = '' }: { cards: { key: string; label: string; content: ReactNode }[]; className?: string }) {
  const ref = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = ref.current;
    if (!list || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const items = Array.from(list.querySelectorAll<HTMLElement>('[data-stack-card]'));
    const dims = items.map((el) => el.querySelector<HTMLElement>('[data-stack-dim]'));
    let raf = 0;
    const update = () => {
      raf = 0;
      items.forEach((card, i) => {
        const next = items[i + 1];
        let covered = 0;
        if (next) {
          const pin = parseFloat(getComputedStyle(card).top) || 0;
          const gap = next.getBoundingClientRect().top - pin;
          covered = Math.min(1, Math.max(0, 1 - gap / card.offsetHeight));
        }
        card.style.transform = covered ? `scale(${1 - covered * 0.06})` : '';
        const dim = dims[i];
        if (dim) dim.style.opacity = String(covered * 0.6);
      });
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        addEventListener('scroll', onScroll, { passive: true });
        addEventListener('resize', onScroll);
        onScroll();
      } else {
        removeEventListener('scroll', onScroll);
        removeEventListener('resize', onScroll);
      }
    });
    io.observe(list);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <ol ref={ref} className={`flex flex-col gap-8 [--stack-top:72px] lg:[--stack-top:100px] ${className}`}>
      {cards.map((c, i) => (
        <li
          key={c.key}
          aria-label={c.label}
          data-stack-card
          className="sticky origin-top overflow-hidden rounded-[28px] border border-hairline bg-surface-2 shadow-[0_-24px_60px_-34px_rgba(0,0,0,0.6)] will-change-transform"
          style={{ top: `calc(var(--stack-top) + ${i * 12}px)` }}>
          {c.content}
          <span data-stack-dim aria-hidden className="pointer-events-none absolute inset-0 bg-page opacity-0" />
        </li>
      ))}
    </ol>
  );
}
