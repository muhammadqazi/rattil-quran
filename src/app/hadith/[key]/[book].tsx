import { useLocalSearchParams } from 'expo-router';

import { HadithBookScreen } from '@/screens/books';

export default function HadithBookRoute() {
  const { key, book, hadith } = useLocalSearchParams<{ key: string; book: string; hadith?: string }>();
  return <HadithBookScreen collectionKey={key} book={Number(book)} focus={hadith ? Number(hadith) : undefined} />;
}
