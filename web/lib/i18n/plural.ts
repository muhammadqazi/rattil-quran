import type { Plural } from './dictionaries/en';
import { fmt } from './fmt';

/** The form of a Plural for n in a language ("{n} days" → "30 days"), with {n} filled by `shown`. */
export function plural(p: Plural, n: number, tag: string, shown: string | number = n): string {
  const form = p[new Intl.PluralRules(tag).select(n)] ?? p.other;
  return fmt(form, { n: shown });
}
