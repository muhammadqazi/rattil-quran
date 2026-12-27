'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

import { CheckIcon, CloseIcon, WarnIcon } from './icons';

type Toast = { id: number; text: string; tone: 'info' | 'error' };
const Ctx = createContext<(text: string, tone?: Toast['tone']) => void>(() => {});

/** Short messages that appear at the bottom and fade after a few seconds ("Copied", "Saved"). */
export function ToastProvider({ children, closeLabel = 'Close' }: { children: ReactNode; closeLabel?: string }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const drop = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const show = useCallback(
    (text: string, tone: Toast['tone'] = 'info') => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-2), { id, text, tone }]);
      window.setTimeout(() => drop(id), 4000);
    },
    [drop],
  );
  return (
    <Ctx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className="toast-in pointer-events-auto flex max-w-md items-center gap-3 rounded-full border border-hairline bg-surface-2 py-2 ps-4 pe-2 text-[14px] text-ink shadow-[0_16px_40px_-20px_rgba(0,0,0,0.5)]">
            {t.tone === 'error' ? <WarnIcon className="size-4 text-alert" /> : <CheckIcon className="size-4" />}
            <span>{t.text}</span>
            <button type="button" onClick={() => drop(t.id)} aria-label={closeLabel} className="grid size-7 place-items-center rounded-full text-ink-2 hover:bg-page hover:text-ink">
              <CloseIcon className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

/** show('Copied') from anywhere under ToastProvider. */
export const useToast = () => useContext(Ctx);
