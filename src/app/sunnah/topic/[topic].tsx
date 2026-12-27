import { useLocalSearchParams } from 'expo-router';

import { SunnahTopicScreen } from '@/screens/sunnah';

export default function SunnahTopicRoute() {
  const { topic } = useLocalSearchParams<{ topic: string }>();
  return <SunnahTopicScreen topic={topic} />;
}
