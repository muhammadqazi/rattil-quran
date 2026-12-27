import { ImageResponse } from 'next/og';

import { readBytes } from '@/lib/data';

export const OG_SIZE = { width: 1200, height: 630 };

const font = (file: string) => readBytes(`assets/fonts/${file}`);

/** The share card: black ground, the ۞ star in white hairlines, a light title and a grey line beneath. */
export async function ogCard({ title, subtitle, kicker }: { title: string; subtitle?: string; kicker?: string }) {
  const [light, semibold] = await Promise.all([font('manrope-300.ttf'), font('manrope-600.ttf')]);
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#000000', color: '#ffffff', fontFamily: 'Manrope', fontWeight: 300, position: 'relative' }}>
        <svg width="560" height="560" viewBox="0 0 100 100" style={{ position: 'absolute', right: -90, top: 35, opacity: 0.22 }}>
          <rect x="17" y="17" width="66" height="66" fill="none" stroke="#ffffff" strokeWidth="0.3" />
          <rect x="17" y="17" width="66" height="66" fill="none" stroke="#ffffff" strokeWidth="0.3" transform="rotate(45 50 50)" />
          <circle cx="50" cy="50" r="30" fill="none" stroke="#ffffff" strokeWidth="0.2" />
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '72px 80px', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            {/* The image renderer can't shape Arabic script, so the brand mark here is the ۞ star alone. */}
            <svg width="48" height="48" viewBox="0 0 100 100">
              <rect x="21" y="21" width="58" height="58" fill="none" stroke="#ffffff" strokeWidth="4" />
              <rect x="21" y="21" width="58" height="58" fill="none" stroke="#ffffff" strokeWidth="4" transform="rotate(45 50 50)" />
              <circle cx="50" cy="50" r="17" fill="none" stroke="#ffffff" strokeWidth="4" />
            </svg>
            <span style={{ fontSize: 24, fontWeight: 600, letterSpacing: 4.8, textTransform: 'uppercase' }}>Rattil Quran</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 780 }}>
            {kicker && <span style={{ fontSize: 26, fontWeight: 600, color: '#9a9a9a', marginBottom: 16 }}>{kicker}</span>}
            <span style={{ fontSize: title.length > 60 ? 50 : 68, lineHeight: 1.12, letterSpacing: title.length > 60 ? -1 : -1.4 }}>{title}</span>
            {subtitle && <span style={{ fontSize: 30, color: '#9a9a9a', marginTop: 22, lineHeight: 1.35 }}>{subtitle}</span>}
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: 'Manrope', data: light, style: 'normal', weight: 300 },
        { name: 'Manrope', data: semibold, style: 'normal', weight: 600 },
      ],
    },
  );
}
