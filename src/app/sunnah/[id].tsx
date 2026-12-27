import { useLocalSearchParams } from 'expo-router';

import { SunnahCardScreen } from '@/screens/sunnah/card';

export default function SunnahCardRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SunnahCardScreen id={id} />;
}
