import type { ReactNode } from 'react';

import { CheckIcon, InfoIcon, WarnIcon } from './icons';

type Tone = 'info' | 'success' | 'error';

/**
 * An inline message in the page (in place of the browser's alert box). "error" is announced at once
 * (role=alert); the others politely (role=status). Colour never carries the meaning alone: each has
 * its own icon and words.
 */
export function Alert({ tone = 'info', title, children, action, className = '' }: { tone?: Tone; title?: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  const Icon = tone === 'error' ? WarnIcon : tone === 'success' ? CheckIcon : InfoIcon;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-2xl border bg-card px-4 py-3.5 text-[15px] leading-relaxed ${tone === 'error' ? 'border-alert/60' : 'border-hairline'} ${className}`}>
      <Icon className={`mt-0.5 size-5 ${tone === 'error' ? 'text-alert' : 'text-ink'}`} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold text-ink">{title}</p>}
        {children && <div className="text-ink-2">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** A full-width notice strip, for something that applies to the whole page. */
export function Banner({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div role="status" className={`border-b border-divider bg-card px-5 py-3 text-center text-[14px] text-ink-2 ${className}`}>
      {children}
    </div>
  );
}
