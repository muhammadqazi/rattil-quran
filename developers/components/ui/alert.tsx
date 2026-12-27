import { Icon } from './icon';

/**
 * A notice inside the page (a banner): a framed box on the dark surface, never a white or red fill.
 * - info: quiet, grey text (role="status")
 * - warn: something to act on, outlined in the text colour (role="alert")
 * - done: a change went through (role="status")
 */
export type AlertTone = 'info' | 'warn' | 'done';

export function Alert({
  tone = 'info',
  title,
  children,
  className = '',
  live = true,
}: {
  tone?: AlertTone;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  /** Announce it (role status/alert). Off for notices that are there when the page opens. */
  live?: boolean;
}) {
  const role = live ? (tone === 'warn' ? 'alert' : 'status') : undefined;
  return (
    <div role={role} className={`ui-alert ui-alert-${tone} ${className}`}>
      <Icon name={tone === 'warn' ? 'alert' : tone === 'done' ? 'check' : 'info'} size={17} className="ui-alert-icon" />
      <div className="ui-alert-body">
        {title && <p className="ui-alert-title">{title}</p>}
        {children}
      </div>
    </div>
  );
}
