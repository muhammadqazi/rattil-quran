import { useSyncExternalStore } from 'react';

/** A tiny in-memory store shared across screens (state that need not survive a restart). */
export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const get = () => value;
  const set = (next: T | ((prev: T) => T)) => {
    value = typeof next === 'function' ? (next as (prev: T) => T)(value) : next;
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  };
  const useValue = () => useSyncExternalStore(subscribe, get);
  /** Re-renders only when the selected part changes (return primitives, not new objects). */
  const useSelect = <S,>(select: (value: T) => S) => useSyncExternalStore(subscribe, () => select(value));
  return { get, set, subscribe, useValue, useSelect };
}
