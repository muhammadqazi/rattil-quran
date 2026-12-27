'use client';

import { useTheme as useSiteTheme } from '@/lib/client-stores';

/** The page theme for the effects ("light" until the browser has read it). */
export function useTheme(): 'dark' | 'light' {
  return useSiteTheme() ?? 'light';
}
