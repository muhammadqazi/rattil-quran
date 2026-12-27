import { useLocalSearchParams } from 'expo-router';

import { ReaderToneProvider } from '@/hooks/use-theme';
import { Reader } from '@/screens/reader';
import { readerTone } from '@/utils/reader-prefs';

export default function ReaderRoute() {
  const { page, verse } = useLocalSearchParams<{ page?: string; verse?: string }>();
  const tone = readerTone.useValue();
  const pageNumber = Math.min(Math.max(Number(page) || 1, 1), 604);
  return (
    <ReaderToneProvider tone={tone}>
      <Reader page={pageNumber} verse={verse} />
    </ReaderToneProvider>
  );
}
