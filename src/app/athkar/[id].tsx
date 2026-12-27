import { useLocalSearchParams } from 'expo-router';

import { AthkarChapterScreen } from '@/screens/tools/athkar';

export default function AthkarChapterRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AthkarChapterScreen id={Number(id)} />;
}
