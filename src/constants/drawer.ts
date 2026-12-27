import type { Href } from 'expo-router';

import { t, type Key } from '@/i18n';

/**
 * The side drawer's destinations. Each is a top-level page: opened from the drawer it replaces
 * whatever was showing (rather than stacking on it) and shows the menu button, not back.
 * Groups are set apart by space in the drawer.
 */
export type DrawerRoute = { route: string; href: Href & string; readonly label: string; isNew?: boolean };

/** A drawer entry; its label is in the app's language, read when shown. */
const entry = (route: string, href: Href & string, labelKey: Key, isNew?: boolean): DrawerRoute => ({
  route,
  href,
  get label() {
    return t(labelKey);
  },
  ...(isNew ? { isNew } : null),
});

export const DRAWER_GROUPS: DrawerRoute[][] = [
  [entry('(tabs)', '/', 'common.drawer.home')],
  [
    entry('seerah/index', '/seerah', 'common.drawer.seerah', true),
    entry('sunnah/index', '/sunnah', 'common.drawer.sunnah', true),
    entry('verses', '/verses', 'common.drawer.verses', true),
    entry('hadith/index', '/hadith', 'common.drawer.hadith'),
    entry('tafsir/index', '/tafsir', 'common.drawer.tafsir'),
  ],
  [
    entry('athkar/index', '/athkar', 'common.drawer.athkar'),
    entry('tasbih', '/tasbih', 'common.drawer.tasbih'),
    entry('names', '/names', 'common.drawer.names'),
  ],
  [
    entry('ramadan/index', '/ramadan', 'common.drawer.ramadan', true),
    entry('prayer', '/prayer', 'common.drawer.prayer'),
    entry('qibla', '/qibla', 'common.drawer.qibla'),
    entry('khatmah', '/khatmah', 'common.drawer.khatmah'),
    entry('calendar', '/calendar', 'common.drawer.calendar'),
    entry('zakat', '/zakat', 'common.drawer.zakat'),
  ],
];

export const DRAWER_ROUTES = DRAWER_GROUPS.flat();

/** Paths of the tabs; "Home" in the drawer covers all of them. */
export const TAB_PATHS = ['/', '/audio', '/mosques', '/alerts'];

/** The drawer entry for a path, if the path is one of the drawer's top-level pages. */
export function drawerRouteFor(pathname: string): DrawerRoute | undefined {
  if (TAB_PATHS.includes(pathname)) return DRAWER_ROUTES[0];
  return DRAWER_ROUTES.find((r) => r.href !== '/' && pathname === r.href);
}
