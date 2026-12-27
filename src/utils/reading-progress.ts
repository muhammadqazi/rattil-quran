import Storage from 'expo-sqlite/kv-store';

const KEY = 'lastReadPage';
const listeners = new Set<() => void>();

let lastRead: number = (() => {
  try {
    const stored = Number(Storage.getItemSync(KEY));
    return stored >= 1 && stored <= 604 ? stored : 1;
  } catch {
    return 1;
  }
})();

/** The page the reader was last on (1 on first launch). */
export function getLastReadPage(): number {
  return lastRead;
}

export function setLastReadPage(page: number) {
  if (page === lastRead) return;
  lastRead = page;
  try {
    Storage.setItemSync(KEY, String(page));
  } catch {
    // Not persisted this time; still updates the in-memory value.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeLastRead(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
