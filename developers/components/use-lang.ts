'use client';

import { usePathname } from 'next/navigation';

import { langOf, stripLang } from '@/lib/i18n';
import { UI } from '@/lib/ui';

/**
 * The current path without its language, the same while a page is prerendered (as /en/docs/…) and
 * in the browser (as /docs/…), so links marked as current don't differ between the two.
 */
export const useSitePath = () => stripLang(usePathname());

/** The page's language, from the address: /ar/… is Arabic. */
export const useLang = () => langOf(usePathname());

/** The interface's words in the page's language. */
export const useUi = () => UI[useLang()];
