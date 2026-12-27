/**
 * Small labels: a status chip (with a dot), a count, or a filled tag for the one thing that must stand
 * out (Urgent, Blocked, New). Black, white and greys only.
 *
 * - on: outlined, white dot (Shown, Super admin)
 * - off: dashed, hollow dot (Hidden)
 * - muted: quiet outline, grey text (Edited)
 * - solid: filled in the text colour (Blocked, Urgent, New)
 */
export type ChipTone = 'on' | 'off' | 'muted' | 'solid';

export function Chip({ tone = 'muted', children, className = '', label }: { tone?: ChipTone; children: React.ReactNode; className?: string; label?: string }) {
  return (
    <span className={`ui-chip ui-chip-${tone} ${className}`} aria-label={label}>
      {(tone === 'on' || tone === 'off') && <span className="ui-chip-dot" aria-hidden />}
      {children}
    </span>
  );
}

/** A count next to a nav item or tab. `strong` fills it (something urgent waits). */
export function Count({ n, strong = false, label }: { n: number; strong?: boolean; label?: string }) {
  return (
    <span className={`ui-count${strong ? ' strong' : ''}`} aria-label={label}>
      {n}
    </span>
  );
}

/** The pill above a page title: a dot (or an icon) and a few words. */
export function Badge({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <span className="ui-badge">
      {icon ?? <span className="ui-badge-dot" aria-hidden />}
      {children}
    </span>
  );
}
