'use client';

import { createContext, useContext } from 'react';

import { DEFAULT_LOCALE, localize, type Locale } from '@/lib/i18n/config';
import { en, type Dict } from '@/lib/i18n/dictionaries/en';

type Ctx = { lang: Locale; ui: Dict['ui'] };
const I18n = createContext<Ctx>({ lang: DEFAULT_LOCALE, ui: en.ui });

/** The page's language and interface words for client components; set once in the root layout. */
export function I18nProvider({ lang, ui, children }: Ctx & { children: React.ReactNode }) {
  return <I18n.Provider value={{ lang, ui }}>{children}</I18n.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18n);
  return { ...ctx, href: (path: string) => localize(ctx.lang, path) };
}
