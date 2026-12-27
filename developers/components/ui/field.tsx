import { useId } from 'react';

/**
 * A text field with its label, an optional hint and an optional error, tied together for screen
 * readers. The input itself is a plain <input> (or <textarea>) in the site's own look: 44px, hairline,
 * rounded 12px, no browser chrome.
 */
export function TextField({
  label,
  hint,
  error,
  className = '',
  multiline = false,
  ...input
}: {
  label: string;
  hint?: string;
  error?: string | null;
  className?: string;
  multiline?: boolean;
} & React.InputHTMLAttributes<HTMLInputElement> &
  React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;
  const common = {
    id,
    'aria-describedby': describedBy,
    'aria-invalid': error ? true : undefined,
    className: `text-input${multiline ? ' text-area' : ''}`,
  };
  return (
    <div className={`ui-field ${className}`}>
      <label htmlFor={id} className="ui-label">
        {label}
      </label>
      {multiline ? (
        <textarea {...(input as React.TextareaHTMLAttributes<HTMLTextAreaElement>)} {...common} />
      ) : (
        <input {...(input as React.InputHTMLAttributes<HTMLInputElement>)} {...common} />
      )}
      {hint && (
        <span id={hintId} className="ui-hint">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="ui-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
