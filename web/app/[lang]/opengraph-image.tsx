import { OG_SIZE, ogCard } from '@/lib/og';

export const alt = 'Rattil Quran: read the Quran with its meaning, recitation and prayer times';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ title: 'A calm place to read, hear and live the Quran', subtitle: 'Free on iPhone and Android. No ads, nothing collected.' });
}
