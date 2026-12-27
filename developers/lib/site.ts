import type { Tr } from './i18n';

export const SITE = {
  name: 'Rattil Quran Developers',
  url: 'https://developers.ratilquran.com',
  description: 'A free API from Rattil Quran, starting with nearby mosques: Sunni mosques and prayer rooms around the world, with photos and the credit each one needs.',
  api: 'https://api.ratilquran.com',
  openapi: 'https://api.ratilquran.com/openapi.json',
  health: 'https://api.ratilquran.com/v1/health',
  contact: 'https://ratilquran.com/contact?subject=api',
  website: 'https://ratilquran.com',
} as const;

export const absolute = (path: string) => new URL(path, SITE.url).toString();

/** `href` is the English path; Arabic pages put /ar in front of it (localize in lib/i18n.ts). */
export type NavItem = { href: string; label: Tr; method?: string };

export const DOCS_NAV: NavItem[] = [
  { href: '/docs/quickstart', label: { en: 'Quickstart', ar: 'البدء السريع' } },
  { href: '/docs/authentication', label: { en: 'Authentication', ar: 'المصادقة' } },
  { href: '/docs/rate-limits', label: { en: 'Rate limits', ar: 'حدود الطلبات' } },
  { href: '/docs/errors', label: { en: 'Errors', ar: 'الأخطاء' } },
  { href: '/docs/attribution', label: { en: 'Attribution and licences', ar: 'النسبة والتراخيص' } },
  { href: '/docs/changelog', label: { en: 'Changelog', ar: 'سجل التغييرات' } },
];

export const REFERENCE_NAV: NavItem[] = [
  { href: '/reference/nearby', label: { en: 'Nearby mosques', ar: 'المساجد القريبة' }, method: 'GET' },
  { href: '/reference/mosque', label: { en: 'One mosque', ar: 'مسجد واحد' }, method: 'GET' },
  { href: '/reference/health', label: { en: 'Health', ar: 'حالة الخدمة' }, method: 'GET' },
];

export const DASHBOARD_NAV: NavItem[] = [
  { href: '/dashboard', label: { en: 'Keys', ar: 'المفاتيح' } },
  { href: '/dashboard/usage', label: { en: 'Usage', ar: 'الاستخدام' } },
  { href: '/dashboard/account', label: { en: 'Account', ar: 'الحساب' } },
];
