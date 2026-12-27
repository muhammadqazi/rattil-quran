import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';

import { GuideArticle, GuideSection, HadithCite, VersePanel, GUIDE_UI } from '@/components/guides/guide-ui';
import { WithSalawat } from '@/components/hadith/hadith-card';
import { AppCta } from '@/components/quran/app-cta';
import { GUIDES, cites, guideMeta, guideVerses, isGuideLang, type GuideLang } from '@/lib/guides';
import { getLang } from '@/lib/i18n/server';
import { LANGUAGES } from '@/lib/i18n/config';
import { SURAHS, surahUrl, verseUrl } from '@/lib/quran';

const PATH = GUIDES.ayatulKursi;

const COPY = {
  en: {
    title: 'Ayat al-Kursi (Al-Baqarah 2:255)',
    metaTitle: 'Ayat al-Kursi: Arabic, meaning and virtues (2:255)',
    description: 'Ayat al-Kursi, verse 255 of Surah Al-Baqarah, in Arabic with its English meaning, where it is in the mushaf, and the authentic hadith on it being the greatest verse and on reciting it before sleep.',
    intro: 'The Verse of the Throne, verse 255 of Surah Al-Baqarah, in Arabic with its meaning, and what the authentic hadith in Sahih Muslim and Sahih al-Bukhari say about it.',
    whereTitle: 'Where it is in the Quran',
    where: (juz: string, page: string) => `It is verse 255 of Surah Al-Baqarah, the second surah. In the 604-page Madinah mushaf it is in juz ${juz}, on page ${page}.`,
    listen: 'To hear it recited, open Surah Al-Baqarah: its player plays the whole surah, and the verse is marked in the text.',
    greatestTitle: 'The greatest verse in the Quran',
    greatest: 'Sahih Muslim reports the Prophet ﷺ asking Ubayy ibn Ka‘b which verse is the greatest:',
    sleepTitle: 'Reciting it before sleep',
    sleep: 'Sahih al-Bukhari reports the story of Abu Hurairah guarding the Zakat of Ramadan, in which reciting Ayat al-Kursi on going to bed is named:',
    seeAlso: 'See also',
    lastTwo: 'The last two verses of Al-Baqarah',
  },
  ar: {
    title: 'آية الكرسي',
    metaTitle: 'آية الكرسي: نصها وتفسيرها وفضلها (البقرة 255)',
    description: 'آية الكرسي، الآية 255 من سورة البقرة، بالرسم العثماني مع التفسير الميسر، وموضعها في المصحف، والأحاديث الصحيحة في أنها أعظم آية وفي قراءتها عند النوم.',
    intro: 'الآية 255 من سورة البقرة بالرسم العثماني مع تفسيرها من التفسير الميسر، وما جاء فيها من الأحاديث في صحيح مسلم وصحيح البخاري.',
    whereTitle: 'موضعها في المصحف',
    where: (juz: string, page: string) => `هي الآية 255 من سورة البقرة، السورة الثانية في ترتيب المصحف، وتقع في الجزء ${juz}، في الصفحة ${page} من مصحف المدينة.`,
    listen: 'للاستماع إليها افتح سورة البقرة: المشغّل فيها يتلو السورة كاملة، والآية معلَّمة في النص.',
    greatestTitle: 'أعظم آية في كتاب الله',
    greatest: 'في صحيح مسلم أن النبي ﷺ سأل أُبيَّ بن كعب عن أعظم آية:',
    sleepTitle: 'قراءتها عند النوم',
    sleep: 'في صحيح البخاري قصة أبي هريرة حين وكّله النبي ﷺ بحفظ زكاة رمضان، وفيها ذكر قراءة آية الكرسي عند النوم:',
    seeAlso: 'انظر أيضًا',
    lastTwo: 'الآيتان الأخيرتان من سورة البقرة',
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  if (!isGuideLang(lang)) return {};
  const c = COPY[lang];
  return guideMeta({ lang, path: PATH, title: c.metaTitle, description: c.description });
}

async function Content({ lang }: { lang: GuideLang }) {
  const c = COPY[lang];
  const ui = GUIDE_UI[lang];
  const num = (n: number) => n.toLocaleString(LANGUAGES[lang].tag);
  const [{ surah, verses, translator }, [greatest, sleep, sleepLong]] = await Promise.all([
    guideVerses(lang, 2, 255),
    cites(['greatestVerse', 'kursiSleep', 'kursiSleepLong'], lang),
  ]);
  const v = verses[0];
  const baqarah = SURAHS[1];
  return (
    <GuideArticle
      lang={lang}
      path={PATH}
      title={c.title}
      intro={c.intro}
      crumbs={[
        { name: ui.quran, path: '/quran' },
        { name: ui.surah(baqarah), path: surahUrl(baqarah) },
      ]}>
      <VersePanel lang={lang} surah={surah} verses={verses} translator={translator} />

      <GuideSection id="where" title={c.whereTitle}>
        <p>{c.where(num(v.juz), num(v.page))}</p>
        <p>
          <Link href={`${surahUrl(baqarah)}#v255`}>{c.listen}</Link>
        </p>
      </GuideSection>

      <GuideSection id="greatest" title={c.greatestTitle}>
        <p>
          <WithSalawat text={c.greatest} />
        </p>
        <HadithCite cite={greatest} lang={lang} />
      </GuideSection>

      <GuideSection id="sleep" title={c.sleepTitle}>
        <p>
          <WithSalawat text={c.sleep} />
        </p>
        <HadithCite cite={sleep} lang={lang} />
        <HadithCite cite={sleepLong} lang={lang} />
      </GuideSection>

      <GuideSection id="more" title={c.seeAlso}>
        <ul className="list-disc space-y-2 ps-5">
          <li>
            <Link href={GUIDES.lastTwo}>{c.lastTwo}</Link>
          </li>
          <li>
            <Link href={verseUrl(baqarah, 255)}>{`${ui.surah(baqarah)} 2:255`}</Link>
          </li>
        </ul>
      </GuideSection>

      <AppCta wide className="mt-16" />
    </GuideArticle>
  );
}

/** English and Arabic only; another language's address is a real 404 (checked before rendering). */
export default async function AyatulKursiPage() {
  const lang = await getLang();
  if (!isGuideLang(lang)) notFound();
  return <Content lang={lang} />;
}
