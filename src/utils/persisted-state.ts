import Storage from 'expo-sqlite/kv-store';
import { useSyncExternalStore } from 'react';

/**
 * A small piece of state saved on the device and shared across screens.
 * Reads synchronously at start-up so the first frame already has the saved value.
 */
export function createPersistedState<T>(key: string, fallback: T, isValid: (value: unknown) => value is T) {
  let value: T = (() => {
    try {
      const raw = Storage.getItemSync(key);
      if (raw === null) return fallback;
      const parsed: unknown = JSON.parse(raw);
      return isValid(parsed) ? parsed : fallback;
    } catch {
      return fallback;
    }
  })();
  const listeners = new Set<() => void>();

  const get = () => value;
  const set = (next: T | ((prev: T) => T)) => {
    value = typeof next === 'function' ? (next as (prev: T) => T)(value) : next;
    try {
      Storage.setItemSync(key, JSON.stringify(value));
    } catch {
      // Not persisted this time; the in-memory value still updates.
    }
    listeners.forEach((listener) => listener());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  const useValue = () => useSyncExternalStore(subscribe, get);

  return { get, set, subscribe, useValue };
}
