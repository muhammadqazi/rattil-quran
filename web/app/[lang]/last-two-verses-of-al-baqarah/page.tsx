import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';

import { AlsoIn, GuideArticle, GuideSection, HadithCite, VersePanel, GUIDE_UI } from '@/components/guides/guide-ui';
import { WithSalawat } from '@/components/hadith/hadith-card';
import { AppCta } from '@/components/quran/app-cta';
import { GUIDES, cites, guideMeta, guideVerses, isGuideLang, type GuideLang } from '@/lib/guides';
import { getLang } from '@/lib/i18n/server';
import { LANGUAGES } from '@/lib/i18n/config';
import { SURAHS, surahUrl } from '@/lib/quran';

const PATH = GUIDES.lastTwo;

const COPY = {
  en: {
    title: 'The last two verses of Surah Al-Baqarah (2:285–286)',
    metaTitle: 'Last two verses of Surah Al-Baqarah (2:285–286)',
    description: 'The last two verses of Surah Al-Baqarah, 2:285 and 2:286, in Arabic with their English meaning, where they are in the mushaf, and the authentic hadith on reciting them at night.',
    intro: 'Verses 285 and 286, the end of Surah Al-Baqarah, in Arabic with their meaning, and what the authentic hadith in Sahih al-Bukhari and Sahih Muslim say about reciting them at night.',
    whereTitle: 'Where they are in the Quran',
    where: (juz: string, page: string, total: string) => `They are the last two of the ${total} verses of Surah Al-Baqarah, the second surah. In the 604-page Madinah mushaf they are in juz ${juz}, on page ${page}.`,
    listen: 'To hear them recited, open Surah Al-Baqarah at verse 285.',
    nightTitle: 'Reciting them at night',
    night: 'Abu Mas‘ud al-Ansari’s narration of the Prophet’s ﷺ words about these two verses is in both Sahih al-Bukhari and Sahih Muslim:',
    seeAlso: 'See also',
    kursi: 'Ayat al-Kursi (2:255)',
  },
  ar: {
    title: 'الآيتان الأخيرتان من سورة البقرة',
    metaTitle: 'خواتيم سورة البقرة: الآيتان 285 و286 وفضلهما',
    description: 'الآيتان الأخيرتان من سورة البقرة (285 و286) بالرسم العثماني مع التفسير الميسر، وموضعهما في المصحف، والأحاديث الصحيحة في قراءتهما في الليل.',
    intro: 'الآيتان 285 و286 من سورة البقرة بالرسم العثماني مع تفسيرهما من التفسير الميسر، وما جاء في قراءتهما في الليل من الأحاديث في صحيح البخاري وصحيح مسلم.',
    whereTitle: 'موضعهما في المصحف',
    where: (juz: string, page: string, total: string) => `هما آخر آيتين من آيات سورة البقرة الـ${total}، السورة الثانية في ترتيب المصحف، وتقعان في الجزء ${juz}، في الصفحة ${page} من مصحف المدينة.`,
    listen: 'للاستماع إليهما افتح سورة البقرة عند الآية 285.',
    nightTitle: 'قراءتهما في الليل',
    night: 'حديث أبي مسعود الأنصاري عن النبي ﷺ في هاتين الآيتين في صحيح البخاري وصحيح مسلم:',
    seeAlso: 'انظر أيضًا',
    kursi: 'آية الكرسي (البقرة 255)',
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
  const [{ surah, verses, translator }, [bukhari, muslim], also] = await Promise.all([
    guideVerses(lang, 2, 285, 286),
    cites(['lastTwoBukhari', 'lastTwoMuslim'], lang),
    cites(['lastTwoBukhari2', 'lastTwoBukhari3', 'lastTwoMuslim2'], lang),
  ]);
  const baqarah = SURAHS[1];
  const pages = [...new Set(verses.map((v) => v.page))].map(num).join('–');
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
        <p>{c.where(num(verses[0].juz), pages, num(baqarah.verses))}</p>
        <p>
          <Link href={`${surahUrl(baqarah)}#v285`}>{c.listen}</Link>
        </p>
      </GuideSection>

      <GuideSection id="night" title={c.nightTitle}>
        <p>
          <WithSalawat text={c.night} />
        </p>
        <HadithCite cite={bukhari} lang={lang} />
        <HadithCite cite={muslim} lang={lang} />
        <AlsoIn cites={also} lang={lang} />
      </GuideSection>

      <GuideSection id="more" title={c.seeAlso}>
        <ul className="list-disc space-y-2 ps-5">
          <li>
            <Link href={GUIDES.ayatulKursi}>{c.kursi}</Link>
          </li>
        </ul>
      </GuideSection>

      <AppCta wide className="mt-16" />
    </GuideArticle>
  );
}

/** English and Arabic only; another language's address is a real 404 (checked before rendering). */
export default async function LastTwoVersesPage() {
  const lang = await getLang();
  if (!isGuideLang(lang)) notFound();
  return <Content lang={lang} />;
}
