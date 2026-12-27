import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { RamadanScreen } from '@/screens/ramadan';
import { SEASON_PREVIEWS, seasonPreview, type SeasonPreview } from '@/utils/season';

export default function RamadanRoute() {
  // Development only: /ramadan?preview=ramadan (or before-ramadan, last-ten, eid) shows that stage.
  const { preview } = useLocalSearchParams<{ preview?: string }>();
  useEffect(() => {
    if (__DEV__ && preview && SEASON_PREVIEWS.includes(preview as SeasonPreview)) seasonPreview.set(preview as SeasonPreview);
  }, [preview]);
  return <RamadanScreen />;
}
