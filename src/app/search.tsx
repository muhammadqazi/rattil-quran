import { useLocalSearchParams } from 'expo-router';

import { SearchScreen } from '@/screens/search';

export default function SearchRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  // A new link with another query starts a fresh search.
  return <SearchScreen key={q ?? ''} initialQuery={q ?? ''} />;
}
