import { findCollection, lookupHadith } from '@/lib/hadith';
import { OG_SIZE, ogCard } from '@/lib/og';
import { excerpt } from '@/lib/quran';

export const alt = 'A hadith with its meaning, on Rattil Quran';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** The collection and number over the English text (the card renderer can't shape Arabic). */
export default async function Image({ params }: { params: Promise<{ collection: string; hadith: string }> }) {
  const { collection, hadith } = await params;
  const c = findCollection(collection);
  const r = c ? await lookupHadith(c, hadith) : null;
  const found = r?.found ?? null;
  if (!c || !found) return ogCard({ title: 'Hadith' });
  const text = found.hadith.en.replace(/ﷺ/g, '(peace be upon him)');
  return ogCard({ kicker: `${c.name} ${found.hadith.ref}`, title: `“${excerpt(text, 140)}”` });
}
