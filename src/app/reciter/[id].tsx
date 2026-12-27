import { useLocalSearchParams } from 'expo-router';

import { ReciterScreen } from '@/screens/audio/reciter';

export default function ReciterRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReciterScreen id={id} />;
}
