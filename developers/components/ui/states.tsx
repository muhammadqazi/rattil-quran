import { Icon, type IconName } from './icon';

/** When a list has nothing in it: an icon in a ring, a line, and what to do next. */
export function EmptyState({ icon = 'inbox', title, children, action }: { icon?: IconName; title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="ui-empty">
      <span className="ui-empty-icon">
        <Icon name={icon} size={18} />
      </span>
      <p className="ui-empty-title">{title}</p>
      {children && <p className="ui-empty-text">{children}</p>}
      {action}
    </div>
  );
}

/** A small spinning ring, for buttons and loading screens. */
export function Spinner({ size = 16, label }: { size?: number; label?: string }) {
  return (
    <span className="ui-spinner" style={{ width: size, height: size }} role={label ? 'status' : undefined} aria-label={label}>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Grey bars where content is about to be, while a page loads. */
export function Skeleton({ lines = 3, className = '' }: { lines?: number; className?: string }) {
  return (
    <div className={`ui-skeleton ${className}`} aria-hidden>
      {Array.from({ length: lines }, (_, i) => (
        <span key={i} />
      ))}
    </div>
  );
}

/** What a route shows while its server work runs (used by loading.tsx files). */
export function LoadingPage({ label }: { label: string }) {
  return (
    <div className="ui-loading" role="status" aria-live="polite">
      <Spinner size={18} />
      <span className="sr-only">{label}</span>
      <Skeleton lines={1} className="w-[40%]" />
      <Skeleton lines={4} />
    </div>
  );
}
