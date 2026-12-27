import type { Metadata } from 'next';
import Link from '@/components/link';
import { notFound } from 'next/navigation';

import { AlsoIn, GuideArticle, GuideSection, HadithCite, VersePanel, GUIDE_UI } from '@/components/guides/guide-ui';
import { WithSalawat } from '@/components/hadith/hadith-card';
import { AppCta } from '@/components/quran/app-cta';
import { GUIDES, cites, guideMeta, guideVerses, isGuideLang, type GuideLang } from '@/lib/guides';
import { getLang } from '@/lib/i18n/server';
import { LANGUAGES } from '@/lib/i18n/config';
import { JUZ, SURAHS, nameIn, versesOf } from '@/lib/quran';

const PATH = GUIDES.ramadan;

const COPY = {
  en: {
    title: 'Finishing the Quran in Ramadan: a khatmah plan',
    metaTitle: 'Ramadan Quran khatmah: finish the Quran in 30 days',
    description: 'A simple plan to finish the Quran in Ramadan: how many pages a day for 30 or 29 days, ways to split the daily reading, and a link to each of the 30 juz, with Al-Baqarah 2:185 and the hadith of Jibril in Ramadan.',
    intro: 'How to read the whole Quran in the month of Ramadan: the arithmetic, ways to split each day, and a juz for every day.',
    planTitle: 'The plan',
    plan: (pages: string, p30: string, p29: string) =>
      `The Madinah mushaf has ${pages} pages in 30 juz. To finish in 30 days, read about ${p30} pages a day, which is about one juz. If the month has 29 days, read about ${p29} pages a day, or one juz a day with two juz on one of the days.`,
    split: (prayer: string, half: string) => `Ways to split a day’s reading: about ${prayer} pages after each of the five daily prayers, or two sittings of about ${half} pages each.`,
    planner: 'Plan it by page with the khatmah planner',
    daysTitle: 'A juz for each day',
    day: 'Day',
    juz: 'Juz',
    starts: 'Starts at',
    page: 'Page',
    whyTitle: 'Ramadan and the Quran',
    why: 'Ramadan is the month in which the Quran was revealed, as Al-Baqarah 2:185 says:',
    jibril: 'And Sahih al-Bukhari reports that Jibril met the Prophet ﷺ every night of Ramadan, and the Prophet ﷺ recited the Quran to him:',
    qadrTitle: 'Laylat al-Qadr',
    qadr: (juz: string) => `Surah Al-Qadr, the 97th surah, in juz ${juz}:`,
    noRulings: 'This page doesn’t cover the rulings of fasting; for those, ask a scholar you trust.',
    seeAlso: 'See also',
    kursi: 'Ayat al-Kursi (2:255)',
    lastTwo: 'The last two verses of Al-Baqarah (2:285–286)',
  },
  ar: {
    title: 'ختمة القرآن في رمضان',
    metaTitle: 'ختمة القرآن في رمضان: خطة لختم القرآن في 30 يومًا',
    description: 'خطة بسيطة لختم القرآن الكريم في رمضان: كم صفحة في اليوم لثلاثين يومًا أو تسعة وعشرين، وطرق لتقسيم ورد اليوم، ورابط لكل جزء من الأجزاء الثلاثين، مع آية البقرة 185 وحديث مدارسة جبريل في رمضان.',
    intro: 'كيف تقرأ القرآن الكريم كاملًا في شهر رمضان: الحساب، وطرق تقسيم ورد اليوم، وجزء لكل يوم.',
    planTitle: 'الخطة',
    plan: (pages: string, p30: string, p29: string) =>
      `يتكوّن مصحف المدينة من ${pages} صفحة في ثلاثين جزءًا. لتختم في ثلاثين يومًا اقرأ نحو ${p30} صفحة في اليوم، أي نحو جزء واحد. وإن كان الشهر تسعة وعشرين يومًا فاقرأ نحو ${p29} صفحة في اليوم، أو جزءًا في كل يوم وجزأين في يوم واحد منها.`,
    split: (prayer: string, half: string) => `طرق لتقسيم ورد اليوم: نحو ${prayer} صفحات بعد كل صلاة من الصلوات الخمس، أو جلستان في كل منهما نحو ${half} صفحات.`,
    planner: 'خطّط ختمتك بالصفحات في أداة الختمة (بالإنجليزية)',
    daysTitle: 'جزء لكل يوم',
    day: 'اليوم',
    juz: 'الجزء',
    starts: 'يبدأ من',
    page: 'الصفحة',
    whyTitle: 'رمضان والقرآن',
    why: 'رمضان هو الشهر الذي أُنزل فيه القرآن، كما في الآية 185 من سورة البقرة:',
    jibril: 'وفي صحيح البخاري أن جبريل كان يلقى النبي ﷺ في كل ليلة من رمضان فيعرض عليه النبي ﷺ القرآن:',
    qadrTitle: 'ليلة القدر',
    qadr: (juz: string) => `سورة القدر، السورة السابعة والتسعون، في الجزء ${juz}:`,
    noRulings: 'لا تتناول هذه الصفحة أحكام الصيام؛ فاسأل عنها عالمًا تثق به.',
    seeAlso: 'انظر أيضًا',
    kursi: 'آية الكرسي (البقرة 255)',
    lastTwo: 'الآيتان الأخيرتان من سورة البقرة (285–286)',
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  if (!isGuideLang(lang)) return {};
  const c = COPY[lang];
  return guideMeta({ lang, path: PATH, title: c.metaTitle, description: c.description });
}

/** Where each juz starts (surah, verse and mushaf page) and how many pages the mushaf has, from the verse data. */
async function juzStarts() {
  const rows = await Promise.all(
    JUZ.map(async (j) => {
      const v = (await versesOf(j.start.s))[j.start.a - 1];
      return { n: j.n, surah: SURAHS[j.start.s - 1], a: j.start.a, page: v.page };
    }),
  );
  const lastSurah = await versesOf(SURAHS.length);
  return { rows, pages: lastSurah[lastSurah.length - 1].page };
}

async function Content({ lang }: { lang: GuideLang }) {
  const c = COPY[lang];
  const ui = GUIDE_UI[lang];
  const num = (n: number) => n.toLocaleString(LANGUAGES[lang].tag);
  const [{ rows, pages }, fasting, qadr, [jibril], also] = await Promise.all([
    juzStarts(),
    guideVerses(lang, 2, 185),
    guideVerses(lang, 97, 1, 5),
    cites(['ramadanJibril'], lang),
    cites(['ramadanJibril2'], lang),
  ]);
  const p30 = Math.round(pages / 30);
  const p29 = Math.round(pages / 29);
  return (
    <GuideArticle lang={lang} path={PATH} title={c.title} intro={c.intro} crumbs={[{ name: ui.quran, path: '/quran' }]}>
      <GuideSection id="plan" title={c.planTitle}>
        <p>{c.plan(num(pages), num(p30), num(p29))}</p>
        <p>{c.split(num(Math.round(p30 / 5)), num(Math.round(p30 / 2)))}</p>
        <p>
          <Link href="/tools/khatmah">{c.planner}</Link>
        </p>
      </GuideSection>

      <GuideSection id="days" title={c.daysTitle}>
        <div className="overflow-x-auto rounded-[20px] border border-hairline">
          <table className="w-full text-start text-[15px]">
            <thead className="bg-surface text-[13px] text-ink-3">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-medium">{c.day}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{c.juz}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{c.starts}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{c.page}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {rows.map((r) => (
                <tr key={r.n}>
                  <td className="px-4 py-2.5 tabular-nums text-ink-3">{num(r.n)}</td>
                  <td className="px-4 py-2.5">
                    <Link href={`/juz/${r.n}`} className="font-medium tabular-nums">
                      {`${c.juz} ${num(r.n)}`}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-ink-2">
                    {nameIn(r.surah, lang)} <span className="tabular-nums">{`${r.surah.n}:${r.a}`}</span>
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-ink-2">{num(r.page)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GuideSection>

      <GuideSection id="why" title={c.whyTitle}>
        <p>{c.why}</p>
        <VersePanel lang={lang} surah={fasting.surah} verses={fasting.verses} translator={fasting.translator} />
        <p className="pt-6">
          <WithSalawat text={c.jibril} />
        </p>
        <HadithCite cite={jibril} lang={lang} />
        <AlsoIn cites={also} lang={lang} />
      </GuideSection>

      <GuideSection id="qadr" title={c.qadrTitle}>
        <p>{c.qadr(num(qadr.verses[0].juz))}</p>
        <VersePanel lang={lang} surah={qadr.surah} verses={qadr.verses} translator={qadr.translator} />
      </GuideSection>

      <p className="mt-10 text-[15px] text-ink-3">{c.noRulings}</p>

      <GuideSection id="more" title={c.seeAlso}>
        <ul className="list-disc space-y-2 ps-5">
          <li>
            <Link href={GUIDES.ayatulKursi}>{c.kursi}</Link>
          </li>
          <li>
            <Link href={GUIDES.lastTwo}>{c.lastTwo}</Link>
          </li>
        </ul>
      </GuideSection>

      <AppCta wide className="mt-16" />
    </GuideArticle>
  );
}

/** English and Arabic only; another language's address is a real 404 (checked before rendering). */
export default async function RamadanKhatmahPage() {
  const lang = await getLang();
  if (!isGuideLang(lang)) notFound();
  return <Content lang={lang} />;
}
