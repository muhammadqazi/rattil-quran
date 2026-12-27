import type { ReactNode } from 'react';

import { CheckIcon } from './icons';

/**
 * The site's page grid: content sits in a 1200px column whose edges are drawn as two faint hairlines
 * down the whole page (see the frame in app/[lang]/layout.tsx). Sections are boxed by full-width
 * hairlines above and below.
 */
export function Container({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1248px] px-5 sm:px-6 ${className}`}>{children}</div>;
}

/** A section boxed by hairlines, with the site's vertical rhythm. */
export function Band({ children, className = '', id, label, labelledBy }: { children: ReactNode; className?: string; id?: string; label?: string; labelledBy?: string }) {
  return (
    <section id={id} aria-label={label} aria-labelledby={labelledBy} className={`relative scroll-mt-32 border-b border-divider py-20 sm:py-28 ${className}`}>
      <Container>{children}</Container>
    </section>
  );
}

/** The small line above a section title. */
export function Eyebrow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`mb-4 flex items-center gap-2.5 text-[14px] font-semibold text-ink-2 ${className}`}>
      <span className="size-[7px] shrink-0 rounded-full bg-accent" aria-hidden />
      {children}
    </p>
  );
}

/** A section title: the lead in the text colour, the rest in grey. */
export function TwoTone({
  lead,
  rest,
  as: Tag = 'h2',
  id,
  className = 'text-[clamp(32px,4.4vw,48px)] leading-[1.08]',
}: {
  lead: string;
  rest?: string;
  as?: 'h1' | 'h2' | 'h3';
  id?: string;
  className?: string;
}) {
  return (
    <Tag id={id} className={`max-w-[900px] text-balance font-semibold tracking-[-0.035em] text-ink ${className}`}>
      {lead}
      {rest ? <span className="text-ink-2"> {rest}</span> : null}
    </Tag>
  );
}

/** A list of short points with ticks. */
export function Checks({ items, className = '' }: { items: string[]; className?: string }) {
  return (
    <ul className={`flex flex-col gap-3 text-[15px] leading-6 text-ink ${className}`}>
      {items.map((p) => (
        <li key={p} className="flex items-start gap-2.5">
          <CheckIcon className="mt-1 size-4 text-ink-2" />
          {p}
        </li>
      ))}
    </ul>
  );
}

/** A card: one step off the page, drawn with a hairline. Never filled with the inverse colour. */
export const cardClass = 'rounded-[24px] border border-hairline bg-card';
