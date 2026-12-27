import { cloneElement, useId } from 'react';

/**
 * A short tip shown on hover and on keyboard focus (CSS only, so it works in server components).
 * The child must be focusable; it gets aria-describedby pointing at the tip.
 */
export function Tooltip({ tip, children, side = 'top' }: { tip: string; children: React.ReactElement<{ 'aria-describedby'?: string }>; side?: 'top' | 'bottom' }) {
  const id = useId();
  return (
    <span className={`ui-tip ui-tip-${side}`}>
      {cloneElement(children, { 'aria-describedby': id })}
      <span role="tooltip" id={id} className="ui-tip-box">
        {tip}
      </span>
    </span>
  );
}
