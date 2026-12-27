import { useLocalSearchParams } from 'expo-router';

import { HadithCollectionScreen } from '@/screens/books';

export default function HadithCollectionRoute() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <HadithCollectionScreen collectionKey={key} />;
}
