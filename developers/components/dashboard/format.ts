import type { Locale } from '@/lib/i18n';
import { dateFormat } from '@/lib/ui';

export const formatDate = (lang: Locale, ms: number) => dateFormat(lang).format(new Date(ms));
/** A 'YYYY-MM-DD' UTC day. */
export const formatDay = (lang: Locale, day: string, short = false) => dateFormat(lang, short).format(new Date(`${day}T00:00:00Z`));
/** Western digits with a thousands comma in both languages (5,000), like the numbers in the code. */
export const formatCount = (n: number) => n.toLocaleString('en-GB');
