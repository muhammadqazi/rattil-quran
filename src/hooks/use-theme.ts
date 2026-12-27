/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { createContext, createElement, useContext, useMemo, type PropsWithChildren } from 'react';

import { Colors, ReaderTones, type ReaderTone } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const ToneContext = createContext<ReaderTone>('default');

export function useTheme() {
  const scheme = useColorScheme();
  const tone = useContext(ToneContext);
  return useMemo(
    () => (tone === 'default' ? Colors[scheme] : { ...Colors[scheme], ...ReaderTones[tone][scheme] }),
    [scheme, tone],
  );
}

/** Applies a reading tone (e.g. sepia) to everything inside it; used around the reader. */
export function ReaderToneProvider({ tone, children }: PropsWithChildren<{ tone: ReaderTone }>) {
  return createElement(ToneContext.Provider, { value: tone }, children);
}
