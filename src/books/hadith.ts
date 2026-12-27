import HADITH from '@/assets/data/hadith.json';
import { getCachedText, setCachedText } from '@/data/user-db';
import { appLanguage, type Language } from '@/i18n';

/** Hadith collections (fawazahmed0/hadith-api, public domain), downloaded a book at a time. */
export type HadithBook = { n: number; title: string; first: number; last: number };
export type HadithCollection = { key: string; name: string; nameAr: string; total: number; sections: HadithBook[] };
export type Hadith = {
  /** The data's own index (used for linking and keys). */
  number: number;
  /** The standard citation as on sunnah.com, e.g. "162c" for Muslim's third report under 162. */
  ref: string;
  en: string;
  ar: string | null;
  grades: string[];
};

export const COLLECTIONS = HADITH as HadithCollection[];
export const collectionByKey = (key: string) => COLLECTIONS.find((c) => c.key === key);

const BASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';

type SectionResponse = {
  hadiths: {
    hadithnumber: number;
    arabicnumber?: number;
    text: string;
    grades?: { name: string; grade: string }[];
  }[];
};

async function fetchSection(edition: string, n: number): Promise<SectionResponse> {
  const res = await fetch(`${BASE}/${edition}/sections/${n}.min.json`);
  if (!res.ok) throw new Error(`Hadith request failed (${res.status})`);
  return (await res.json()) as SectionResponse;
}

/** "162.03" → "162c": the standard number, with a letter for each report grouped under it. */
function citation(arabic: number | undefined, fallback: number): string {
  if (arabic === undefined) return String(fallback);
  const whole = Math.floor(arabic);
  const part = Math.round((arabic - whole) * 100);
  return part ? `${whole}${String.fromCharCode(96 + part)}` : String(whole);
}

/** The dataset's code for each app language that has hadith translations (English otherwise). */
const EDITION_LANGUAGE: Partial<Record<Language, string>> = { bn: 'ben', fr: 'fra', id: 'ind', ru: 'rus', tr: 'tur', ur: 'urd' };

/**
 * One book of a collection with the Arabic alongside (cached for offline reading). The meaning is
 * in the app's language where the collection has that translation, English otherwise; in Arabic
 * the hadith stands alone. `en` holds whichever meaning is shown.
 */
export async function loadHadithBook(key: string, n: number): Promise<Hadith[]> {
  const lang = appLanguage.get();
  const code = EDITION_LANGUAGE[lang];
  const cacheItem = `${key}:${n}:v3:${lang}`;
  const cached = getCachedText('hadith', cacheItem);
  if (cached) return JSON.parse(cached) as Hadith[];

  const [en, ar, local] = await Promise.all([
    fetchSection(`eng-${key}`, n),
    fetchSection(`ara-${key}`, n).catch(() => null),
    code ? fetchSection(`${code}-${key}`, n).catch(() => null) : Promise.resolve(null),
  ]);
  const arabic = new Map(ar?.hadiths.map((h) => [h.hadithnumber, h.text]) ?? []);
  const translated = new Map(local?.hadiths.map((h) => [h.hadithnumber, h.text?.trim()]) ?? []);
  const list: Hadith[] = en.hadiths
    .filter((h) => h.text?.trim())
    .map((h) => ({
      number: h.hadithnumber,
      ref: citation(h.arabicnumber, h.hadithnumber),
      en: lang === 'ar' ? '' : translated.get(h.hadithnumber) || h.text.trim(),
      ar: arabic.get(h.hadithnumber)?.trim() || null,
      grades: (h.grades ?? []).map((g) => `${g.grade} (${g.name})`),
    }));
  setCachedText('hadith', cacheItem, JSON.stringify(list));
  return list;
}
