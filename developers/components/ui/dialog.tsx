'use client';

import { useEffect, useId, useRef } from 'react';

import { Button } from './button';
import { Icon } from './icon';

/**
 * Rattil's own dialog, on the browser's <dialog> opened as a modal: the page behind can't be reached,
 * Escape closes it, focus goes in and comes back to where it was. Drawn on the dark surface with a
 * hairline, never white. Never window.alert / confirm / prompt.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  closeLabel,
  initialFocus,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  closeLabel: string;
  /** A selector inside the dialog to focus first (the safe choice for a confirm). */
  initialFocus?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const back = useRef<Element | null>(null);
  const id = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      back.current = document.activeElement;
      d.showModal();
      const first = initialFocus ? d.querySelector<HTMLElement>(initialFocus) : null;
      first?.focus();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open, initialFocus]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    const closed = () => {
      if (back.current instanceof HTMLElement) back.current.focus();
    };
    d.addEventListener('close', closed);
    return () => d.removeEventListener('close', closed);
  }, []);

  return (
    <dialog
      ref={ref}
      className="ui-dialog"
      aria-labelledby={`${id}-title`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // A click on the backdrop (the dialog element itself, outside its box) closes it.
        if (e.target === ref.current) onClose();
      }}>
      <div className="ui-dialog-box">
        <div className="ui-dialog-head">
          <h2 id={`${id}-title`}>{title}</h2>
          <button type="button" className="iconbtn" aria-label={closeLabel} onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </div>
        {children && <div className="ui-dialog-body">{children}</div>}
        {footer && <div className="ui-dialog-foot">{footer}</div>}
      </div>
    </dialog>
  );
}

/**
 * "Are you sure?" for things that are hard to take back. The safe button (keep) has focus first; the
 * confirming one is outlined (danger) or filled, never red.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel,
  busyLabel,
  pending = false,
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: React.ReactNode;
  children?: React.ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  busyLabel?: string;
  pending?: boolean;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={() => !pending && onCancel()}
      title={title}
      closeLabel={cancelLabel}
      initialFocus="[data-safe]"
      footer={
        <>
          <Button data-safe onClick={onCancel} disabled={pending}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={pending}>
            {pending ? (busyLabel ?? confirmLabel) : confirmLabel}
          </Button>
        </>
      }>
      {children}
    </Dialog>
  );
}
