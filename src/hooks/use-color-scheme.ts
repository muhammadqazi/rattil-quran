import { useSyncExternalStore } from 'react';
import { useColorScheme as useSystemColorScheme } from 'react-native';

import { getAppearancePreference, subscribeAppearance } from '@/utils/appearance';

/**
 * The colour scheme the app should render in. Reads the saved preference synchronously
 * (dark by default), so the very first frame — including the splash — is already correct.
 */
export function useColorScheme(): 'light' | 'dark' {
  const preference = useSyncExternalStore(subscribeAppearance, getAppearancePreference);
  const system = useSystemColorScheme();
  if (preference === 'system') return system === 'light' ? 'light' : 'dark';
  return preference;
}
