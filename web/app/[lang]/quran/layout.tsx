import { QuranFont } from '@/components/quran/quran-font';

/** Preloads the Quran font on these pages (components/quran/quran-font.tsx). */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <QuranFont>{children}</QuranFont>;
}
