import { Tabs } from 'expo-router';

import { AppTabBar } from '@/components/app-tab-bar';
import { AppTabsConfig } from '@/constants/tabs';
import { useT } from '@/i18n';

/** The main tabs, drawn with our own tab bar. */
export default function AppTabs() {
  useT(); // Re-render the titles when the language changes.
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <AppTabBar {...props} />}>
      {AppTabsConfig.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.label }} />
      ))}
    </Tabs>
  );
}
