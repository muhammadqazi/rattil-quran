'use client';

import { useId, useState } from 'react';

/**
 * Rattil's own on/off switch: a button with role="switch". Space or Enter flips it; clicking the
 * words beside it does too. With `name`, a hidden input sends "1" while it's on (as the Checkbox does).
 */
export function Switch({
  checked,
  defaultChecked = false,
  onChange,
  name,
  children,
  hint,
  disabled = false,
}: {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  name?: string;
  children: React.ReactNode;
  hint?: React.ReactNode;
  disabled?: boolean;
}) {
  const [own, setOwn] = useState(defaultChecked);
  const on = checked ?? own;
  const id = useId();
  const flip = () => {
    if (disabled) return;
    setOwn(!on);
    onChange?.(!on);
  };
  return (
    <div className="ui-check">
      {name && on && <input type="hidden" name={name} value="1" />}
      <button type="button" role="switch" aria-checked={on} aria-labelledby={`${id}-label`} disabled={disabled} onClick={flip} className="ui-switch">
        <span aria-hidden />
      </button>
      <span onClick={flip} className="ui-check-text">
        <span id={`${id}-label`}>{children}</span>
        {hint && <span className="ui-check-hint">{hint}</span>}
      </span>
    </div>
  );
}
