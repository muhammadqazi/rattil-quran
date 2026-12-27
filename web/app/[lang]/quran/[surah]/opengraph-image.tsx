import { findSurah } from '@/lib/quran';
import { OG_SIZE, ogCard } from '@/lib/og';

export const alt = 'A surah of the Quran on Rattil Quran';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ surah: string }> }) {
  const s = findSurah((await params).surah);
  if (!s) return ogCard({ title: 'The Quran' });
  return ogCard({ kicker: `Surah ${s.n}`, title: `Surah ${s.name}`, subtitle: `${s.meaning}. ${s.verses} verses, revealed in ${s.place}.` });
}
