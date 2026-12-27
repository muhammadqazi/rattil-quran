import { useSyncExternalStore } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';

import { getAppearancePreference, subscribeAppearance } from '@/utils/appearance';

const subscribeNoop = () => () => {};

/**
 * Web variant: static rendering has no stored preference, so the server snapshot renders
 * the default (dark) and the client switches to the saved preference after hydration.
 */
export function useColorScheme(): 'light' | 'dark' {
  const hasHydrated = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const preference = useSyncExternalStore(subscribeAppearance, getAppearancePreference, () => 'dark' as const);
  const system = useSystemColorScheme();

  if (!hasHydrated) return 'dark';
  if (preference === 'system') return system === 'light' ? 'light' : 'dark';
  return preference;
}
