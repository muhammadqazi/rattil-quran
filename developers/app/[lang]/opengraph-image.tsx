import { ImageResponse } from 'next/og';

import { LOCALES } from '@/lib/i18n';

export const alt = 'Rattil Quran Developers: a free API for nearby mosques';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// Made at build time, once for each language (in English for both).
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

/** The share image: black, with white light type. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#000000', padding: 80, color: '#ffffff' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 26, fontWeight: 600, letterSpacing: 5, textTransform: 'uppercase' }}>
          <span>Rattil Quran</span>
          <span style={{ color: '#9a9a9a' }}>Developers</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: 76, lineHeight: 1.05, letterSpacing: -2, maxWidth: 980 }}>Mosques near any point, free for your app.</div>
          <div style={{ fontSize: 30, color: '#9a9a9a' }}>GET api.ratilquran.com/v1/mosques/nearby</div>
        </div>
        <div style={{ height: 1, width: '100%', background: '#2a2a2a' }} />
      </div>
    ),
    size,
  );
}
