import { notFound } from 'next/navigation';
import { lang } from 'next/root-params';

import { isLocale, type Locale } from './i18n';

/** The page's language, from the [lang] root segment (as on the website, web/lib/i18n/server.ts). Server Components only. */
export async function getLang(): Promise<Locale> {
  const l = await lang();
  if (!isLocale(l)) notFound();
  return l;
}
