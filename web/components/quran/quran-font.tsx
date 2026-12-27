import { Amiri_Quran } from 'next/font/google';

// The same Amiri Quran as the root layout (same --font-amiri-quran), declared again with preload on:
// on the Quran pages its Arabic text is the largest thing in view, so the font file is requested with
// the page instead of after the CSS. The root layout keeps preload off for every other page.
const amiriQuran = Amiri_Quran({ subsets: ['arabic'], weight: '400', variable: '--font-amiri-quran', display: 'swap', preload: true });

/** Wraps a Quran section's pages; `display: contents` keeps the wrapper out of the layout. */
export function QuranFont({ children }: { children: React.ReactNode }) {
  return (
    <div className={amiriQuran.variable} style={{ display: 'contents' }}>
      {children}
    </div>
  );
}
