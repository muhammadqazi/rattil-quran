/**
 * A table in the boards' style: grey small headings, hairline rows, no outer box. Scrolls sideways
 * on narrow screens. `caption` is for screen readers (and shown when `showCaption`).
 */
export function Table({ caption, children, className = '' }: { caption?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`ui-table ${className}`}>
      <table>
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}
