import 'server-only';

import type { Metadata } from 'next';

import { GUIDES_REVIEWED } from '@/lib/features';
import { bookUrl, collectionName, findCollection, hadithOf, hadithUrl } from '@/lib/hadith';
import { localize, type Locale } from '@/lib/i18n/config';
import { pageMeta } from '@/lib/i18n/server';
import { SURAHS, localVerses, openingOf, translatorOf, verseUrl, type Surah } from '@/lib/quran';
import type { GuideLang } from '@/lib/guide-routes';

export { GUIDES, GUIDE_LANGS, GUIDE_PATHS, guideForVerse, isGuideLang, type GuideLang } from '@/lib/guide-routes';

/**
 * A guide page's metadata: self-canonical, hreflang between English and Arabic only (the other
 * languages have no version of it), and `noindex, follow` until the reviewer has approved the guides.
 */
export function guideMeta({ lang, path, title, description }: { lang: GuideLang; path: string; title: string; description: string }): Metadata {
  const base = pageMeta({ lang, path, title, description });
  return {
    ...base,
    alternates: {
      canonical: localize(lang, path),
      languages: { en: localize('en', path), ar: localize('ar', path), 'x-default': localize('en', path) },
    },
    ...(GUIDES_REVIEWED ? {} : { robots: { index: false, follow: true } }),
  };
}

/**
 * Every hadith the guides and surah pages cite. Each is found in the site's own data by its
 * collection, the book it sits in and its reference number (`ref`, the number printed in the
 * book), never by the dataset's running number. If the data doesn't hold that reference, the
 * build fails rather than show a wrong text. `about` is a short description in our own words of
 * what the narration is about: not a translation (the English hadith translations aren't licensed
 * for the website).
 */
const CITES = {
  // Al-Baqarah 2:255. Ubayy answers with the verse's opening words; the narration doesn't use the name.
  greatestVerse: {
    collection: 'muslim',
    book: 6,
    ref: '810',
    about: {
      en: 'The Prophet ﷺ asked Ubayy ibn Ka‘b which verse of the Book of Allah he held to be the greatest. Ubayy answered with the opening words of this verse, and the Prophet ﷺ struck his chest and praised his knowledge.',
      ar: 'سأل النبي ﷺ أُبيَّ بن كعب عن أعظم آية في كتاب الله، فأجاب بأول هذه الآية، فضرب النبي ﷺ في صدره وهنّأه بالعلم.',
    },
  },
  kursiSleep: {
    collection: 'bukhari',
    book: 66,
    ref: '5010',
    about: {
      en: 'Abu Hurairah, set to guard the Zakat of Ramadan, caught someone taking from it. The man told him to recite Ayat al-Kursi on going to bed, so that a guardian from Allah would stay with him until morning. The Prophet ﷺ said he had told the truth, though he was a liar, and that it was Satan.',
      ar: 'وكّل النبي ﷺ أبا هريرة بحفظ زكاة رمضان، فأمسك بمن جاء يأخذ منها، فدلّه على قراءة آية الكرسي عند النوم، فأخبره النبي ﷺ أنه صدقه في ذلك مع أنه كذوب، وأنه شيطان.',
    },
  },
  kursiSleepLong: {
    collection: 'bukhari',
    book: 40,
    ref: '2311',
    about: {
      en: 'The longer account of the same event, over three nights, ending with the advice to recite Ayat al-Kursi from its beginning to its end on going to bed.',
      ar: 'الرواية المطوّلة للقصة نفسها في ثلاث ليال، وفيها قراءة آية الكرسي من أولها إلى آخرها عند النوم.',
    },
  },
  lastTwoBukhari: {
    collection: 'bukhari',
    book: 66,
    ref: '5009',
    about: {
      en: 'Abu Mas‘ud reports that the Prophet ﷺ said the last two verses of Al-Baqarah suffice whoever recites them at night.',
      ar: 'يروي أبو مسعود أن النبي ﷺ أخبر أن الآيتين من آخر سورة البقرة تكفيان من قرأهما في ليلة.',
    },
  },
  lastTwoBukhari2: { collection: 'bukhari', book: 64, ref: '4008', about: null },
  lastTwoBukhari3: { collection: 'bukhari', book: 66, ref: '5040', about: null },
  lastTwoMuslim: {
    collection: 'muslim',
    book: 6,
    ref: '807a',
    about: {
      en: 'Abd al-Rahman ibn Yazid met Abu Mas‘ud at the Ka‘bah and asked him about the two verses at the end of Al-Baqarah; he related the same words from the Prophet ﷺ.',
      ar: 'لقي عبد الرحمن بن يزيد أبا مسعود عند البيت فسأله عن الآيتين من آخر سورة البقرة، فحدّثه بالحديث نفسه عن النبي ﷺ.',
    },
  },
  lastTwoMuslim2: { collection: 'muslim', book: 6, ref: '808a', about: null },
  kahfFirstTen: {
    collection: 'muslim',
    book: 6,
    ref: '809a',
    about: {
      en: 'Abu al-Darda’ reports that the Prophet ﷺ said whoever learns by heart ten verses from the beginning of Surah Al-Kahf is protected from the Dajjal.',
      ar: 'يروي أبو الدرداء أن النبي ﷺ أخبر أن من حفظ عشر آيات من أول سورة الكهف عُصم من الدجال.',
    },
  },
  kahfLastTen: {
    collection: 'muslim',
    book: 6,
    ref: '809b',
    about: {
      en: 'The same hadith through other chains. In Shu‘bah’s wording it is the end of Al-Kahf; in Hammam’s, the beginning.',
      ar: 'الحديث نفسه بأسانيد أخرى، وفي رواية شعبة أنها من آخر الكهف، وفي رواية همام أنها من أوله.',
    },
  },
  kahfSakinah: {
    collection: 'muslim',
    book: 6,
    ref: '795a',
    about: {
      en: 'Al-Bara’ reports that a man was reciting Surah Al-Kahf when a cloud came over him and drew nearer, and his tethered horse took fright. The Prophet ﷺ said it was the sakinah, the tranquillity that came down for the Quran.',
      ar: 'يروي البراء أن رجلًا كان يقرأ سورة الكهف فغشيته سحابة ونفر فرسه، فأخبر النبي ﷺ أنها السكينة نزلت للقرآن.',
    },
  },
  kahfSakinahBukhari: {
    collection: 'bukhari',
    book: 66,
    ref: '5011',
    about: {
      en: 'The same account from al-Bara’ in Sahih al-Bukhari.',
      ar: 'الرواية نفسها عن البراء في صحيح البخاري.',
    },
  },
  kahfSakinahBukhari2: { collection: 'bukhari', book: 61, ref: '3614', about: null },
  ikhlasThirdMuslim: {
    collection: 'muslim',
    book: 6,
    ref: '811a',
    about: {
      en: 'Abu al-Darda’ reports that the Prophet ﷺ asked whether any of them was unable to recite a third of the Quran in a night, and said that Surah Al-Ikhlas equals a third of the Quran.',
      ar: 'يروي أبو الدرداء أن النبي ﷺ سأل أصحابه هل يعجز أحدهم أن يقرأ ثلث القرآن في ليلة، ثم أخبر أن سورة الإخلاص تعدل ثلث القرآن.',
    },
  },
  ikhlasThirdMuslim2: {
    collection: 'muslim',
    book: 6,
    ref: '812a',
    about: {
      en: 'Abu Hurairah reports that the Prophet ﷺ gathered the people to recite a third of the Quran to them, recited Surah Al-Ikhlas, and told them it equals a third of the Quran.',
      ar: 'يروي أبو هريرة أن النبي ﷺ جمع الناس ليقرأ عليهم ثلث القرآن، فقرأ سورة الإخلاص، وأخبرهم أنها تعدل ثلث القرآن.',
    },
  },
  ikhlasThirdBukhari: {
    collection: 'bukhari',
    book: 66,
    ref: '5013',
    about: {
      en: 'Abu Sa‘id al-Khudri reports that a man heard another repeating Surah Al-Ikhlas and seemed to think it little; the Prophet ﷺ said it equals a third of the Quran.',
      ar: 'يروي أبو سعيد الخدري أن رجلًا سمع آخر يردّد سورة الإخلاص وكأنه يستقلّها، فأخبر النبي ﷺ أنها تعدل ثلث القرآن.',
    },
  },
  ramadanJibril: {
    collection: 'bukhari',
    book: 30,
    ref: '1902',
    about: {
      en: 'Ibn ‘Abbas reports that the Prophet ﷺ was the most generous of people, and most of all in Ramadan, when Jibril met him every night of the month until it ended and the Prophet ﷺ recited the Quran to him.',
      ar: 'يروي ابن عباس أن النبي ﷺ كان أجود الناس، وأجود ما يكون في رمضان حين يلقاه جبريل كل ليلة حتى ينسلخ الشهر، فيعرض عليه القرآن.',
    },
  },
  ramadanJibril2: {
    collection: 'bukhari',
    book: 66,
    ref: '4997',
    about: {
      en: 'The same report from Ibn ‘Abbas, in the Book of the Virtues of the Quran.',
      ar: 'الرواية نفسها عن ابن عباس في كتاب فضائل القرآن.',
    },
  },
} as const satisfies Record<string, { collection: string; book: number; ref: string; about: { en: string; ar: string } | null }>;

export type CiteId = keyof typeof CITES;

export type Cite = {
  id: CiteId;
  /** "Sahih Muslim 810", with the reference as the data has it. */
  label: string;
  ar: string;
  href: string;
  about: string | null;
  grades: { by: string; grade: string }[];
};

/** A cited hadith from the data, in the page's language. Throws if the data doesn't hold it. */
export async function cite(id: CiteId, lang: Locale): Promise<Cite> {
  const spec = CITES[id];
  const c = findCollection(spec.collection);
  if (!c) throw new Error(`guides: no collection ${spec.collection}`);
  const h = (await hadithOf(c, spec.book)).find((x) => x.ref === spec.ref);
  if (!h) throw new Error(`guides: ${spec.collection} ${spec.ref} is not in book ${spec.book} of the data`);
  return {
    id,
    label: `${collectionName(c, lang)} ${h.ref}`,
    ar: h.ar,
    // Its own page; a hadith without one (no standard number in the data) links to its book.
    href: hadithUrl(c, h) ?? bookUrl(c, spec.book),
    about: spec.about ? spec.about[lang === 'ar' ? 'ar' : 'en'] : null,
    grades: h.grades,
  };
}

export const cites = (ids: CiteId[], lang: Locale) => Promise.all(ids.map((id) => cite(id, lang)));

export type GuideVerse = { a: number; ar: string; bismillah: boolean; meaning: string; juz: number; page: number };

/**
 * Verses `from`–`to` of a surah: the Arabic from Tanzil (data/surah/<n>.json), unchanged, and the
 * meaning in the page's language (Pickthall in English, al-Muyassar in Arabic) from the site's data.
 */
export async function guideVerses(lang: Locale, surah: number, from: number, to = from) {
  const [all, translator] = await Promise.all([localVerses(lang, surah), translatorOf(lang)]);
  const s: Surah = SURAHS[surah - 1];
  const verses: GuideVerse[] = all.slice(from - 1, to).map((v) => {
    const o = openingOf(surah, v);
    return { a: v.a, ar: o.text, bismillah: o.bismillah, meaning: v.en, juz: v.juz, page: v.page };
  });
  return { surah: s, verses, translator, url: verseUrl(s, from) };
}

/** Where a surah starts and ends in the mushaf, from its verses' records. */
export async function surahSpan(lang: Locale, surah: number) {
  const all = await localVerses(lang, surah);
  const first = all[0];
  const last = all[all.length - 1];
  return { juzFrom: first.juz, juzTo: last.juz, pageFrom: first.page, pageTo: last.page };
}
