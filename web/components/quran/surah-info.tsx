import Link from '@/components/link';

import { HadithCite } from '@/components/guides/guide-ui';
import { WithSalawat } from '@/components/hadith/hadith-card';
import { GUIDES_REVIEWED } from '@/lib/features';
import { GUIDES, cites, isGuideLang, type CiteId, type GuideLang } from '@/lib/guides';
import { LANGUAGES, type Locale } from '@/lib/i18n/config';
import { nameIn, verseUrl, type Surah, type Verse } from '@/lib/quran';

/**
 * The surah info section at the top of a surah page, in English and
 * Arabic. Its facts all come from data/surahs.json and the verse records (Tanzil's metadata), and
 * the questions are answered from those facts only. The virtues (authentic hadith in the site's own
 * data) and the Al-Kahf Friday block wait for the reviewer, behind GUIDES_REVIEWED. No FAQ schema.
 */

type Facts = { name: string; n: string; verses: string; makki: boolean; order: string; juz: string; pages: string; manyJuz: boolean };

const COPY = {
  en: {
    title: 'About the surah',
    number: 'Surah number',
    verses: 'Verses',
    place: 'Revelation',
    makki: 'Makki (Makkah)',
    madani: 'Madani (Madinah)',
    order: 'Order of revelation',
    juz: 'Juz',
    pages: 'Mushaf pages',
    note: 'From Tanzil’s Quran metadata. The Makki or Madani classification and the order of revelation are as given in Tanzil’s data; scholars differ on some surahs.',
    questions: 'Questions',
    qa: (s: Surah, f: Facts) => [
      { q: `How many verses does Surah ${f.name} have?`, a: `Surah ${f.name} has ${f.verses} verses.` },
      {
        q: `Was Surah ${f.name} revealed in Makkah or Madinah?`,
        a: f.makki ? `Tanzil’s data classifies it as a Makki surah, revealed in Makkah.` : `Tanzil’s data classifies it as a Madani surah, revealed in Madinah.`,
      },
      { q: `What does the name ${f.name} mean?`, a: `${f.name} (${s.arabic}) means “${s.meaning}”.` },
      { q: `Which number is Surah ${f.name} in the Quran?`, a: `It is surah ${f.n} of 114 in the order of the mushaf, and number ${f.order} in the order of revelation given in Tanzil’s data.` },
      { q: `Which juz is Surah ${f.name} in?`, a: f.manyJuz ? `It runs across juz ${f.juz}.` : `It is in juz ${f.juz}.` },
      { q: `On which page of the mushaf is Surah ${f.name}?`, a: `In the 604-page Madinah mushaf it is on page${f.pages.includes('–') ? 's' : ''} ${f.pages}.` },
    ],
    virtues: 'Virtues in the authentic hadith',
    virtuesNote: 'Narrations from the hadith collections on this site, quoted in Arabic and linked to their pages. The line beneath each describes it in our own words.',
    guides: 'Guides',
    keyVerses: 'Key verses',
    friday: 'Reading Al-Kahf on Friday',
    fridayBody: 'Many Muslims read Al-Kahf every Friday. The Islamic day begins at sunset, so its time is often described as from sunset on Thursday to sunset on Friday. For what applies to you, ask a scholar you trust.',
    fridayLink: 'When to read it and what the narrations say',
    first: 'Verses 1–10',
    last: 'Verses 101–110',
  },
  ar: {
    title: 'عن السورة',
    number: 'رقم السورة',
    verses: 'عدد الآيات',
    place: 'النزول',
    makki: 'مكية',
    madani: 'مدنية',
    order: 'ترتيب النزول',
    juz: 'الجزء',
    pages: 'صفحات المصحف',
    note: 'من بيانات مشروع تنزيل. تصنيف السورة مكية أو مدنية وترتيب نزولها كما في بيانات تنزيل، وللعلماء في بعض السور أقوال مختلفة.',
    questions: 'أسئلة',
    qa: (_s: Surah, f: Facts) => [
      { q: `كم عدد آيات سورة ${f.name}؟`, a: `عدد آيات سورة ${f.name}: ${f.verses}.` },
      { q: `هل سورة ${f.name} مكية أم مدنية؟`, a: f.makki ? 'صُنّفت في بيانات مشروع تنزيل سورةً مكية، نزلت في مكة.' : 'صُنّفت في بيانات مشروع تنزيل سورةً مدنية، نزلت في المدينة.' },
      { q: `ما ترتيب سورة ${f.name} في المصحف؟`, a: `هي السورة رقم ${f.n} من 114 سورة في ترتيب المصحف، ورقمها في ترتيب النزول ${f.order} بحسب بيانات تنزيل.` },
      { q: `في أي جزء تقع سورة ${f.name}؟`, a: f.manyJuz ? `تمتد في الأجزاء ${f.juz}.` : `تقع في الجزء ${f.juz}.` },
      { q: `في أي صفحة من المصحف تقع سورة ${f.name}؟`, a: f.pages.includes('–') ? `تقع في الصفحات ${f.pages} من مصحف المدينة (604 صفحات).` : `تقع في الصفحة ${f.pages} من مصحف المدينة (604 صفحات).` },
    ],
    virtues: 'فضلها في الأحاديث الصحيحة',
    virtuesNote: 'أحاديث من كتب الحديث في هذا الموقع بنصها العربي ورابط صفحتها، وتحت كل حديث وصف موجز بكلماتنا.',
    guides: 'صفحات ذات صلة',
    keyVerses: 'آيات بارزة',
    friday: 'قراءة سورة الكهف يوم الجمعة',
    fridayBody: 'يقرأ كثير من المسلمين سورة الكهف كل جمعة. ويبدأ اليوم في التقويم الإسلامي من غروب الشمس، فكثيرًا ما يوصف وقتها بأنه من غروب شمس الخميس إلى غروب شمس الجمعة. واسأل عالمًا تثق به عمّا يخصّك.',
    fridayLink: 'متى تُقرأ وما جاء فيها من الأحاديث',
    first: 'الآيات 1–10',
    last: 'الآيات 101–110',
  },
} as const;

/** Surahs whose virtues are in the site's hadith data (the audit's list), with their guide pages and key verses. */
const VIRTUES: Record<number, { cites: CiteId[]; guides: { path: string; en: string; ar: string }[]; verses: { a: number; en: string; ar: string }[] }> = {
  2: {
    cites: ['greatestVerse', 'lastTwoBukhari', 'lastTwoMuslim'],
    guides: [
      { path: GUIDES.ayatulKursi, en: 'Ayat al-Kursi (2:255)', ar: 'آية الكرسي (البقرة 255)' },
      { path: GUIDES.lastTwo, en: 'The last two verses of Al-Baqarah (2:285–286)', ar: 'الآيتان الأخيرتان من سورة البقرة (285–286)' },
    ],
    verses: [
      { a: 255, en: '2:255, Ayat al-Kursi', ar: 'الآية 255، آية الكرسي' },
      { a: 285, en: '2:285', ar: 'الآية 285' },
      { a: 286, en: '2:286', ar: 'الآية 286' },
    ],
  },
  18: {
    cites: ['kahfFirstTen', 'kahfSakinah'],
    guides: [{ path: GUIDES.kahfFriday, en: 'Reading Surah Al-Kahf on Friday', ar: 'قراءة سورة الكهف يوم الجمعة' }],
    verses: [],
  },
  112: { cites: ['ikhlasThirdMuslim', 'ikhlasThirdBukhari'], guides: [], verses: [] },
};

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-divider py-3 sm:border-b-0 sm:py-0">
      <dt className="text-[13px] text-ink-3">{label}</dt>
      <dd className="mt-1 text-[16px] font-medium text-ink tabular-nums">{value}</dd>
    </div>
  );
}

async function Virtues({ surah, lang }: { surah: Surah; lang: GuideLang }) {
  const v = VIRTUES[surah.n];
  const c = COPY[lang];
  const list = await cites(v.cites, lang);
  const kahf = surah.n === 18;
  return (
    <>
      <section aria-labelledby="virtues-title" className="mt-8">
        <h3 id="virtues-title" className="text-[18px] font-semibold text-ink">
          {c.virtues}
        </h3>
        <p className="mt-1 text-[14px] text-ink-3">{c.virtuesNote}</p>
        <div className="mt-4 space-y-4">
          {list.map((h) => (
            <HadithCite key={h.id} cite={h} lang={lang} />
          ))}
        </div>
        {(v.guides.length > 0 || v.verses.length > 0) && (
          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-[15px]">
            {v.guides.length > 0 && (
              <div>
                <p className="text-[13px] text-ink-3">{c.guides}</p>
                <ul className="mt-1 space-y-1">
                  {v.guides.map((g) => (
                    <li key={g.path}>
                      <Link href={g.path} className="text-accent underline-offset-4 hover:underline">
                        {g[lang]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {v.verses.length > 0 && (
              <div>
                <p className="text-[13px] text-ink-3">{c.keyVerses}</p>
                <ul className="mt-1 space-y-1">
                  {v.verses.map((k) => (
                    <li key={k.a}>
                      <Link href={verseUrl(surah, k.a)} className="text-accent underline-offset-4 hover:underline">
                        {k[lang]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>
      {kahf && (
        <section aria-labelledby="friday-title" className="mt-8 rounded-[20px] border border-hairline bg-surface p-6">
          <h3 id="friday-title" className="text-[18px] font-semibold text-ink">
            {c.friday}
          </h3>
          <p className="mt-2 text-[16px] leading-[1.7] text-ink-2">
            <WithSalawat text={c.fridayBody} />
          </p>
          <p className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
            <Link href={GUIDES.kahfFriday} className="font-medium text-accent underline-offset-4 hover:underline">
              {c.fridayLink}
            </Link>
            <Link href={verseUrl(surah, 1)} className="text-accent underline-offset-4 hover:underline">
              {c.first}
            </Link>
            <Link href={verseUrl(surah, surah.verses - 9)} className="text-accent underline-offset-4 hover:underline">
              {c.last}
            </Link>
          </p>
        </section>
      )}
    </>
  );
}

/** The section itself. Other languages show nothing yet: its words exist in English and Arabic only. */
export async function SurahInfo({ surah, verses, lang }: { surah: Surah; verses: Verse[]; lang: Locale }) {
  if (!isGuideLang(lang)) return null;
  const c = COPY[lang];
  const num = (n: number) => n.toLocaleString(LANGUAGES[lang].tag);
  const span = (a: number, b: number) => (a === b ? num(a) : `${num(a)}–${num(b)}`);
  const first = verses[0];
  const last = verses[verses.length - 1];
  const facts: Facts = {
    name: nameIn(surah, lang),
    n: num(surah.n),
    verses: num(surah.verses),
    makki: surah.place === 'Makkah',
    order: num(surah.order),
    juz: span(first.juz, last.juz),
    pages: span(first.page, last.page),
    manyJuz: first.juz !== last.juz,
  };
  const qa = c.qa(surah, facts);
  return (
    <section aria-labelledby="about-title" className="mt-8 rounded-[24px] border border-hairline p-6 sm:p-7">
      <h2 id="about-title" className="text-[20px] font-semibold tracking-[-0.02em] text-ink">
        {c.title}
      </h2>
      <dl className="mt-4 grid gap-x-6 sm:grid-cols-3 sm:gap-y-5">
        <Fact label={c.number} value={facts.n} />
        <Fact label={c.verses} value={facts.verses} />
        <Fact label={c.place} value={facts.makki ? c.makki : c.madani} />
        <Fact label={c.order} value={facts.order} />
        <Fact label={c.juz} value={facts.juz} />
        <Fact label={c.pages} value={facts.pages} />
      </dl>
      <p className="mt-4 text-[13px] leading-relaxed text-ink-3">{c.note}</p>

      <details className="group mt-5 border-t border-divider pt-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-medium text-ink [&::-webkit-details-marker]:hidden">
          {c.questions}
          <span className="grid size-7 shrink-0 place-items-center rounded-full border border-hairline text-[16px] leading-none text-ink transition-transform duration-200 group-open:rotate-45" aria-hidden>
            +
          </span>
        </summary>
        <dl className="mt-3 divide-y divide-divider">
          {qa.map((x) => (
            <div key={x.q} className="py-3">
              <dt className="text-[16px] font-medium text-ink">{x.q}</dt>
              <dd className="mt-1 text-[15px] leading-[1.7] text-ink-2">{x.a}</dd>
            </div>
          ))}
        </dl>
      </details>

      {GUIDES_REVIEWED && VIRTUES[surah.n] && <Virtues surah={surah} lang={lang} />}
    </section>
  );
}
