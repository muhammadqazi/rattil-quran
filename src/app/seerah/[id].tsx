import { useLocalSearchParams } from 'expo-router';

import { SeerahEpisodeScreen } from '@/screens/seerah/episode';

export default function SeerahEpisodeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SeerahEpisodeScreen id={id} />;
}
