import Link from '@/components/link';

import { GUIDES, guideForVerse, isGuideLang } from '@/lib/guides';
import type { Locale } from '@/lib/i18n/config';

const LABELS: Record<string, { en: string; ar: string }> = {
  [GUIDES.ayatulKursi]: { en: 'Ayat al-Kursi: its meaning and the hadith about it', ar: 'آية الكرسي: تفسيرها وما جاء فيها من الأحاديث' },
  [GUIDES.lastTwo]: { en: 'The last two verses of Al-Baqarah and the hadith about them', ar: 'الآيتان الأخيرتان من سورة البقرة وما جاء فيهما' },
  [GUIDES.kahfFriday]: { en: 'Reading Surah Al-Kahf on Friday', ar: 'قراءة سورة الكهف يوم الجمعة' },
  [GUIDES.ramadan]: { en: 'Finishing the Quran in Ramadan', ar: 'ختمة القرآن في رمضان' },
};

/** On a verse that has a guide page (English and Arabic, once reviewed), a link to it. */
export function VerseGuideLink({ surah, ayah, lang, className = '' }: { surah: number; ayah: number; lang: Locale; className?: string }) {
  const path = guideForVerse(surah, ayah);
  if (!path || !isGuideLang(lang)) return null;
  return (
    <p className={`text-center text-[15px] ${className}`}>
      <Link href={path} className="font-medium text-accent underline-offset-4 hover:underline">
        {LABELS[path][lang]}
      </Link>
    </p>
  );
}
