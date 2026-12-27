import Storage from 'expo-sqlite/kv-store';
import { Appearance } from 'react-native';

export type AppearancePreference = 'dark' | 'light' | 'system';

/** The app is dark unless the reader chooses otherwise. */
export const DEFAULT_APPEARANCE: AppearancePreference = 'dark';

const KEY = 'appearance';

function readStored(): AppearancePreference {
  try {
    const stored = Storage.getItemSync(KEY);
    return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : DEFAULT_APPEARANCE;
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

let current: AppearancePreference = readStored();
const listeners = new Set<() => void>();

function applyNative(preference: AppearancePreference) {
  // Overrides the scheme for native views (keyboard, alerts, sheets); 'unspecified' follows the OS.
  Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
}

/** Applies the saved preference to native views. Call once at start-up. */
export function applyStoredAppearance() {
  applyNative(current);
}

export function getAppearancePreference(): AppearancePreference {
  return current;
}

export function setAppearancePreference(preference: AppearancePreference) {
  current = preference;
  try {
    Storage.setItemSync(KEY, preference);
  } catch {
    // Persisting failed; still apply for this session.
  }
  applyNative(preference);
  listeners.forEach((listener) => listener());
}

export function subscribeAppearance(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
