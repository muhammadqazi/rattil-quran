import type { ImageSourcePropType } from 'react-native';

import { t } from '@/i18n';

export type AppTab = {
  /** Route name inside `src/app/(tabs)`. */
  name: 'index' | 'audio' | 'mosques' | 'alerts';
  href: '/' | '/audio' | '/mosques' | '/alerts';
  /** In the app's language, read when shown. */
  readonly label: string;
  /** Line-art template icon (built by scripts/build-tab-icons.mjs); the tab bar tints it. */
  icon: ImageSourcePropType;
};

export const AppTabsConfig: readonly AppTab[] = [
  {
    name: 'index',
    href: '/',
    get label() {
      return t('common.tab.quran');
    },
    icon: require('@/assets/images/tabs/quran.png'),
  },
  {
    name: 'audio',
    href: '/audio',
    get label() {
      return t('common.tab.audio');
    },
    icon: require('@/assets/images/tabs/audio.png'),
  },
  {
    name: 'mosques',
    href: '/mosques',
    get label() {
      return t('common.tab.mosques');
    },
    icon: require('@/assets/images/tabs/mosques.png'),
  },
  {
    name: 'alerts',
    href: '/alerts',
    get label() {
      return t('common.tab.alerts');
    },
    icon: require('@/assets/images/tabs/alerts.png'),
  },
];
