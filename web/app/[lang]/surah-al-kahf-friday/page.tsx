import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';

import { AlsoIn, GuideArticle, GuideSection, HadithCite, GUIDE_UI } from '@/components/guides/guide-ui';
import { AppCta } from '@/components/quran/app-cta';
import { GUIDES, cites, guideMeta, isGuideLang, surahSpan, type GuideLang } from '@/lib/guides';
import { getLang } from '@/lib/i18n/server';
import { LANGUAGES } from '@/lib/i18n/config';
import { SURAHS, surahUrl, verseUrl } from '@/lib/quran';

const PATH = GUIDES.kahfFriday;
const KAHF = SURAHS[17];

const COPY = {
  en: {
    title: 'Reading Surah Al-Kahf on Friday',
    metaTitle: 'Surah Al-Kahf on Friday: when to read it and what hadith say',
    description: 'Reading Surah Al-Kahf on Friday: when people read it, what the authentic hadith in Sahih Muslim and Sahih al-Bukhari say about the surah, and where to find it in the mushaf.',
    intro: 'Many Muslims read Surah Al-Kahf, the 18th surah, every Friday. Here is when people read it, what the authentic narrations in Sahih Muslim and Sahih al-Bukhari say about the surah, and where to find it.',
    whenTitle: 'When people read it',
    when: 'The Islamic day begins at sunset, so scholars who speak of reading Al-Kahf on Friday describe its time as running from sunset on Thursday to sunset on Friday; some speak of the daytime of Friday. This page gives no ruling: for what applies to you, ask a scholar you trust.',
    narrationsTitle: 'What the authentic narrations say',
    narrations: 'These narrations are about the surah itself; they don’t name Friday.',
    tenTitle: 'The first ten verses and the Dajjal',
    sakinahTitle: 'Tranquillity over the one reciting it',
    openTitle: 'Read it or listen to it',
    open: (verses: string, juz: string, pages: string) => `Surah Al-Kahf has ${verses} verses. In the 604-page Madinah mushaf it is in juz ${juz}, on pages ${pages}.`,
    read: 'Read Surah Al-Kahf (with its recitation player)',
    first: 'The first ten verses',
    last: 'The last ten verses',
    jumuah: 'Prayer times for Jumu‘ah in your city',
  },
  ar: {
    title: 'قراءة سورة الكهف يوم الجمعة',
    metaTitle: 'قراءة سورة الكهف يوم الجمعة: وقتها وما ورد فيها',
    description: 'قراءة سورة الكهف يوم الجمعة: متى يقرؤها الناس، وما جاء في السورة من الأحاديث الصحيحة في صحيح مسلم وصحيح البخاري، وموضعها في المصحف.',
    intro: 'يقرأ كثير من المسلمين سورة الكهف، السورة الثامنة عشرة، كل جمعة. في هذه الصفحة وقت قراءتها عند الناس، وما جاء في السورة من الأحاديث في صحيح مسلم وصحيح البخاري، وموضعها في المصحف.',
    whenTitle: 'متى يقرؤها الناس',
    when: 'يبدأ اليوم في التقويم الإسلامي من غروب الشمس، فالعلماء الذين يذكرون قراءة سورة الكهف يوم الجمعة يصفون وقتها بأنه من غروب شمس الخميس إلى غروب شمس الجمعة، ومنهم من يذكر نهار الجمعة. ولا تتضمن هذه الصفحة فتوى؛ فاسأل عالمًا تثق به عمّا يخصّك.',
    narrationsTitle: 'ما جاء في الأحاديث الصحيحة',
    narrations: 'هذه الأحاديث في فضل السورة نفسها، ولا تذكر يوم الجمعة.',
    tenTitle: 'العشر الأوائل والعصمة من الدجال',
    sakinahTitle: 'السكينة تنزل على قارئها',
    openTitle: 'اقرأها أو استمع إليها',
    open: (verses: string, juz: string, pages: string) => `عدد آيات سورة الكهف ${verses}، وتقع في الجزء ${juz}، في الصفحات ${pages} من مصحف المدينة.`,
    read: 'اقرأ سورة الكهف (مع مشغّل التلاوة)',
    first: 'الآيات العشر الأولى',
    last: 'الآيات العشر الأخيرة',
    jumuah: 'مواقيت صلاة الجمعة في مدينتك',
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  if (!isGuideLang(lang)) return {};
  const c = COPY[lang];
  return guideMeta({ lang, path: PATH, title: c.metaTitle, description: c.description });
}

/** Verse numbers as small links to their pages. */
function VerseChips({ from, to, lang }: { from: number; to: number; lang: GuideLang }) {
  const num = (n: number) => n.toLocaleString(LANGUAGES[lang].tag);
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {Array.from({ length: to - from + 1 }, (_, i) => from + i).map((a) => (
        <li key={a}>
          <Link href={verseUrl(KAHF, a)} className="inline-grid min-w-10 place-items-center rounded-full border border-hairline px-3 py-1 text-[14px] tabular-nums text-ink-2 no-underline transition-colors hover:border-accent hover:text-accent">
            {num(a)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

async function Content({ lang }: { lang: GuideLang }) {
  const c = COPY[lang];
  const ui = GUIDE_UI[lang];
  const num = (n: number) => n.toLocaleString(LANGUAGES[lang].tag);
  const [[first, last, sakinah, sakinahBukhari], also, span] = await Promise.all([
    cites(['kahfFirstTen', 'kahfLastTen', 'kahfSakinah', 'kahfSakinahBukhari'], lang),
    cites(['kahfSakinahBukhari2'], lang),
    surahSpan(lang, KAHF.n),
  ]);
  const range = (a: number, b: number) => (a === b ? num(a) : `${num(a)}–${num(b)}`);
  return (
    <GuideArticle
      lang={lang}
      path={PATH}
      title={c.title}
      intro={c.intro}
      crumbs={[
        { name: ui.quran, path: '/quran' },
        { name: ui.surah(KAHF), path: surahUrl(KAHF) },
      ]}>
      <GuideSection id="when" title={c.whenTitle}>
        <p>{c.when}</p>
      </GuideSection>

      <GuideSection id="narrations" title={c.narrationsTitle}>
        <p>{c.narrations}</p>
        <h3 className="pt-2 text-[19px] font-semibold text-ink">{c.tenTitle}</h3>
        <HadithCite cite={first} lang={lang} />
        <HadithCite cite={last} lang={lang} />
        <h3 className="pt-2 text-[19px] font-semibold text-ink">{c.sakinahTitle}</h3>
        <HadithCite cite={sakinah} lang={lang} />
        <HadithCite cite={sakinahBukhari} lang={lang} />
        <AlsoIn cites={also} lang={lang} />
      </GuideSection>

      <GuideSection id="open" title={c.openTitle}>
        <p>{c.open(num(KAHF.verses), range(span.juzFrom, span.juzTo), range(span.pageFrom, span.pageTo))}</p>
        <p>
          <Link href={surahUrl(KAHF)}>{c.read}</Link>
        </p>
        <div>
          <p className="text-[15px] font-medium text-ink">{c.first}</p>
          <VerseChips from={1} to={10} lang={lang} />
        </div>
        <div>
          <p className="text-[15px] font-medium text-ink">{c.last}</p>
          <VerseChips from={KAHF.verses - 9} to={KAHF.verses} lang={lang} />
        </div>
        <p>
          <Link href="/prayer-times">{c.jumuah}</Link>
        </p>
      </GuideSection>

      <AppCta wide className="mt-16" />
    </GuideArticle>
  );
}

/** English and Arabic only; another language's address is a real 404 (checked before rendering). */
export default async function KahfFridayPage() {
  const lang = await getLang();
  if (!isGuideLang(lang)) notFound();
  return <Content lang={lang} />;
}
