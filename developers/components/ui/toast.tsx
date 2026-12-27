'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import { Icon } from './icon';

/**
 * Short messages that come and go at the bottom of the screen ("Copied", "Key revoked"), in a live
 * region so screen readers hear them. One provider in the root layout; `useToast()` anywhere below.
 */
type Tone = 'done' | 'info' | 'warn';
type Item = { id: number; text: string; tone: Tone };

const Ctx = createContext<(text: string, tone?: Tone) => void>(() => {});

export const useToast = () => useContext(Ctx);

export function ToastProvider({ children, closeLabel }: { children: React.ReactNode; closeLabel: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(0);
  const timers = useRef(new Map<number, number>());

  const remove = useCallback((id: number) => {
    setItems((all) => all.filter((i) => i.id !== id));
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (text: string, tone: Tone = 'done') => {
      const id = ++next.current;
      setItems((all) => [...all.slice(-2), { id, text, tone }]);
      timers.current.set(id, window.setTimeout(() => remove(id), tone === 'warn' ? 7000 : 3200));
    },
    [remove],
  );

  useEffect(() => {
    const all = timers.current;
    return () => all.forEach((t) => window.clearTimeout(t));
  }, []);

  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="ui-toasts" aria-live="polite" aria-atomic="false">
        {items.map((i) => (
          <div key={i.id} className={`ui-toast ui-toast-${i.tone}`} role={i.tone === 'warn' ? 'alert' : 'status'}>
            <Icon name={i.tone === 'warn' ? 'alert' : i.tone === 'done' ? 'check' : 'info'} size={16} />
            <span className="flex-1">{i.text}</span>
            <button type="button" className="ui-toast-close" aria-label={closeLabel} onClick={() => remove(i.id)}>
              <Icon name="close" size={14} />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
