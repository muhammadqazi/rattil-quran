'use client';

import { usePathname } from 'next/navigation';

import { LANGUAGES, LOCALES, switchPath, type Locale } from '@/lib/i18n/config';

import { useI18n } from './i18n';
import { Select } from './ui/select';

/** Every language in its own name; choosing one opens this same page in it. */
export function LanguageSwitcher({ className = '', align = 'end' }: { className?: string; align?: 'start' | 'end' }) {
  const { lang, ui } = useI18n();
  const pathname = usePathname();
  return (
    <Select<Locale>
      label={ui.language}
      value={lang}
      options={LOCALES.map((l) => ({ value: l, label: LANGUAGES[l].name, hint: l === 'en' ? undefined : LANGUAGES[l].english }))}
      // A full load: each language has its own <html lang>, and the theme script must run again.
      onChange={(l) => window.location.assign(switchPath(pathname, l) + window.location.hash)}
      align={align}
      className={className}
    />
  );
}
