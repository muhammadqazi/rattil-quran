'use client';

import { useSyncExternalStore } from 'react';

/**
 * Browser-only values (the clock, the theme, things saved in localStorage) read through
 * useSyncExternalStore: the server renders the fallback, the browser the real value, no mismatch.
 */

// ---- The clock: one shared ticker, so every countdown on a page moves together.
let now = 0; // set when the first component subscribes, never during server rendering
const clockListeners = new Set<() => void>();
let timer: number | undefined;
function subscribeClock(cb: () => void) {
  if (clockListeners.size === 0) {
    now = Date.now();
    timer = window.setInterval(() => {
      now = Date.now();
      clockListeners.forEach((l) => l());
    }, 30_000);
  }
  clockListeners.add(cb);
  return () => {
    clockListeners.delete(cb);
    if (clockListeners.size === 0) window.clearInterval(timer);
  };
}
/** The current time (refreshed every 30 s), or null while rendering on the server. */
export const useNow = () =>
  useSyncExternalStore(
    subscribeClock,
    () => now || null,
    () => null,
  );

// ---- The theme, as set on <html data-theme> by the inline script and the toggle.
function subscribeTheme(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => obs.disconnect();
}
export const useTheme = () =>
  useSyncExternalStore(
    subscribeTheme,
    () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
    () => null,
  );

// ---- A JSON value saved in localStorage, shared by every component that reads the same key.
const stores = new Map<string, { value: unknown; raw: string | null; listeners: Set<() => void> }>();
function storeFor(key: string) {
  let s = stores.get(key);
  if (!s) {
    s = { value: null, raw: null, listeners: new Set() };
    stores.set(key, s);
  }
  return s;
}
function read(key: string) {
  const s = storeFor(key);
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(key);
  } catch {}
  if (raw !== s.raw) {
    s.raw = raw;
    try {
      s.value = raw === null ? null : JSON.parse(raw);
    } catch {
      s.value = null;
    }
  }
  return s.value;
}
export function writeStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
  storeFor(key).listeners.forEach((l) => l());
}
export function useStored<T>(key: string | undefined): T | null {
  return useSyncExternalStore(
    (cb) => {
      if (!key) return () => {};
      const s = storeFor(key);
      s.listeners.add(cb);
      return () => s.listeners.delete(cb);
    },
    () => (key ? (read(key) as T | null) : null),
    () => null,
  );
}
