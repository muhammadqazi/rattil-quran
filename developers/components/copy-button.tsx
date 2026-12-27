'use client';

import { useState } from 'react';

import { Icon } from './ui/icon';
import { useToast } from './ui/toast';
import { useUi } from './use-lang';

/**
 * Copies `text`, shows a tick for a moment and a toast ("Copied"). Its name is `label`, or
 * "Copy <what>", or "Copy code", in the page's language. `children` draws a labelled button (the class
 * then usually being a .btn) instead of the bare icon.
 */
export function CopyButton({
  text,
  label,
  what,
  className = 'copy',
  children,
}: {
  text: string;
  label?: string;
  what?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const t = useUi().copy;
  const toast = useToast();
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      toast(t.done);
      window.setTimeout(() => setDone(false), 1800);
    } catch {
      toast(t.failed, 'warn');
    }
  };
  return (
    <button type="button" className={className} onClick={copy} aria-label={children ? undefined : (label ?? (what ? t.named(what) : t.code))} data-done={done || undefined}>
      <Icon name={done ? 'check' : 'copy'} size={children ? 15 : 16} />
      {children}
    </button>
  );
}
