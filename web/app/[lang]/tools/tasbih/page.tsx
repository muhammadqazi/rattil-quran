import type { Metadata } from 'next';

import { pageMeta } from '@/lib/i18n/server';

import { Tasbih } from '@/components/landing/tasbih';
import { ToolPage } from '@/components/tools/tool-page';

export const metadata: Metadata = pageMeta({
  lang: 'en',
  english: true,
  path: '/tools/tasbih',
  title: 'Online Tasbih Counter for Daily Dhikr',
  description: 'A free online tasbih: count SubhanAllah, Alhamdulillah and Allahu Akbar 33 times each, with a running total kept in your browser.',
});

export default function TasbihPage() {
  return (
    <ToolPage slug="tasbih" title="Tasbih" intro="Tap the centre to count. After 33, it moves on to the next dhikr, as after each prayer.">
      <Tasbih storageKey="rattil.tasbih" />
      <div className="mx-auto mt-16 max-w-xl space-y-4 text-[16px] leading-relaxed text-ink-2">
        <h2 className="text-[22px] text-ink">After each prayer</h2>
        <p>
          SubhanAllah 33 times, Alhamdulillah 33 times and Allahu Akbar 33 times, as the Prophet ﷺ taught (Sahih Muslim 1352). Your count is
          saved in this browser, so you can come back to it.
        </p>
      </div>
    </ToolPage>
  );
}
