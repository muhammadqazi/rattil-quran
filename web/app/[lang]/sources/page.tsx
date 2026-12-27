import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';

import { ProsePage } from '@/components/prose-page';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/sources',
  title: 'Sources and Credits for the Quran, Hadith and Audio',
  description: 'Where the Quran text, translations, hadith collections, recitations and prayer-time calculations on Rattil Quran come from, and the licence for each.',
});

export default function Sources() {
  return (
    <ProsePage path="/sources"
      title="Sources and credits"
      intro={<p>Everything on this website comes from a source you can check. The app lists its own sources under Settings, then Sources and credits.</p>}>
      <h2>Quran text</h2>
      <p>
        Tanzil Quran Text (Uthmani, version 1.1), copyright © 2007–2026 Tanzil Project, licensed under Creative Commons Attribution 3.0. It
        is reproduced verbatim, unchanged. Follow updates at <a href="https://tanzil.net">tanzil.net</a>.
      </p>
      <h2>English translation</h2>
      <p>
        Marmaduke Pickthall, <em>The Meaning of the Glorious Koran</em> (1930), in the public domain. Text from{' '}
        <a href="https://tanzil.net/trans/">Tanzil’s translations</a>.
      </p>
      <h2>Recitations</h2>
      <p>
        Full-surah recitations by Mishary Rashid Alafasy, Sa’ud ash-Shuraim, Abdur-Rahman as-Sudais and Mahmoud Khalil al-Husary, streamed
        from <a href="https://mp3quran.net">mp3quran.net</a>.
      </p>
      <h2>Prayer times and Qibla</h2>
      <p>
        Calculated with <a href="https://github.com/batoulapps/adhan-js">Adhan</a> by Batoul Apps (MIT licence), using the method followed in
        each country.
      </p>
      <h2>Typefaces</h2>
      <ul>
        <li>Amiri Quran by Khaled Hosny (SIL Open Font License)</li>
        <li>Aref Ruqaa by Abdullah Aref (SIL Open Font License)</li>
        <li>Manrope by Mikhail Sharanda (SIL Open Font License)</li>
      </ul>
    </ProsePage>
  );
}
