import type { Dict } from '@/lib/i18n/dictionaries/en';

/** The developers site (the free API): Arabic readers get its Arabic pages, everyone else English. */
export const developersUrl = (lang: string) => (lang === 'ar' ? 'https://developers.ratilquran.com/ar' : 'https://developers.ratilquran.com');

/**
 * The main navigation, in the site header, by how much room each
 * needs: tier 1 shows as soon as a bar has links (lg), tier 2 joins it in the header from xl, tier 3
 * stays in the drawer (and the footer). Measured so Russian and German fit in the header's 1152 px.
 */
export const navItems = (ui: Dict['ui'], lang: string) => [
  { href: '/quran', label: ui.nav.read, tier: 1 },
  { href: '/prayer-times', label: ui.nav.prayer, tier: 1 },
  { href: '/nearby-mosques', label: ui.nav.mosques, tier: 1 },
  { href: '/hadith', label: ui.nav.hadith, tier: 2 },
  { href: '/tools', label: ui.nav.tools, tier: 2 },
  { href: '/blog', label: ui.nav.articles, tier: 3 },
  { href: developersUrl(lang), label: ui.nav.developers, tier: 2 },
];
