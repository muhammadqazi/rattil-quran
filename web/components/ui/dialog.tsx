'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

import { CloseIcon } from './icons';

/**
 * A modal in the site's look (in place of the browser's confirm and prompt boxes). Built on <dialog>
 * opened with showModal(), so focus stays inside, the page behind is inert and Escape closes it.
 * "sheet" rises from the bottom on phones and sits centred from the sm breakpoint.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  closeLabel = 'Close',
  variant = 'dialog',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children?: ReactNode;
  footer?: ReactNode;
  closeLabel?: string;
  variant?: 'dialog' | 'sheet';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    else if (!open && d.open) d.close();
  }, [open]);
  const sheet = variant === 'sheet';
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto w-[min(520px,calc(100vw-32px))] rounded-[28px] border border-hairline bg-surface-2 p-0 text-ink backdrop:bg-black/60 backdrop:backdrop-blur-sm ${
        sheet ? 'max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none' : ''
      }`}>
      <div className="flex items-start gap-4 px-6 pt-6">
        <h2 id={titleId} className="flex-1 text-[20px] leading-snug tracking-[-0.02em]">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label={closeLabel} className="-me-2 -mt-1 grid size-10 place-items-center rounded-full text-ink-2 hover:bg-page hover:text-ink">
          <CloseIcon className="size-5" />
        </button>
      </div>
      {children && <div className="px-6 pt-3 text-[15px] leading-relaxed text-ink-2">{children}</div>}
      {footer && <div className="flex flex-wrap justify-end gap-3 px-6 pb-6 pt-6">{footer}</div>}
      {!footer && <div className="pb-6" />}
    </dialog>
  );
}
