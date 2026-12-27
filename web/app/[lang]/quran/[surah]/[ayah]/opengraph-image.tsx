import { excerpt, findSurah, versesOf } from '@/lib/quran';
import { OG_SIZE, ogCard } from '@/lib/og';

export const alt = 'A verse of the Quran with its meaning, on Rattil Quran';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ surah: string; ayah: string }> }) {
  const { surah, ayah } = await params;
  const s = findSurah(surah);
  const v = s && (await versesOf(s.n))[Number(ayah) - 1];
  if (!s || !v) return ogCard({ title: 'The Quran' });
  return ogCard({ kicker: `${s.name} ${s.n}:${v.a}`, title: `“${excerpt(v.en, 150)}”` });
}
