'use client';

import NextLink from 'next/link';
import type { ComponentProps } from 'react';

import { useI18n } from './i18n';

/**
 * next/link that keeps the reader in their language: href="/quran" goes to /fr/quran on the French
 * site. A link that leaves the language (an English-only page) is a plain full load, because each
 * language is its own <html> and the theme script has to run again.
 */
export default function Link({ href, prefetch, replace, scroll, shallow, passHref, legacyBehavior, locale, onNavigate, ...rest }: ComponentProps<typeof NextLink>) {
  const { lang, href: localize } = useI18n();
  if (typeof href !== 'string') return <NextLink href={href} {...{ prefetch, replace, scroll, ...rest }} />;
  const to = localize(href);
  const leaves = lang !== 'en' && to.startsWith('/') && to !== `/${lang}` && !to.startsWith(`/${lang}/`) && !to.startsWith(`/${lang}#`);
  if (leaves) return <a href={to} {...rest} />;
  return <NextLink href={to} {...{ prefetch, replace, scroll, shallow, passHref, legacyBehavior, locale, onNavigate, ...rest }} />;
}
