import 'server-only';

import surahData from '@/data/surahs.json';
import juzData from '@/data/juz.json';
import fatihah from '@/data/surah/1.json';
import { memo, memoBytes, readJson, readJsonSized } from '@/lib/data';

export type Surah = (typeof surahData.surahs)[number];
export type Verse = { a: number; ar: string; en: string; juz: number; page: number; sajdah?: boolean };
export type Juz = (typeof juzData.juz)[number];

export const SURAHS: Surah[] = surahData.surahs;
export const JUZ: Juz[] = juzData.juz;
export const TANZIL_NOTICE = surahData.notice;

const bySlug = new Map(SURAHS.map((s) => [s.slug, s]));

/** A surah by its slug ("al-kahf") or number ("18"). */
export function findSurah(key: string): Surah | undefined {
  if (/^\d+$/.test(key)) return SURAHS[Number(key) - 1];
  return bySlug.get(key.toLowerCase());
}

const surahFile = memo(30, (n) => readJson<{ verses: Verse[] }>(`data/surah/${n}.json`));
export async function versesOf(n: number): Promise<Verse[]> {
  return (await surahFile(String(n))).verses;
}

type Translation = { notice: string; id: string; translator: string; verses: string[][] };
// A whole-Quran translation is 1–2.5 MB; keep a few by size (see memoBytes in lib/data.ts).
const translationFile = memoBytes(4 * 1024 * 1024, (lang) => readJsonSized<Translation>(`data/trans/${lang}.json`));
const translation = (lang: string) => (lang === 'en' ? Promise.resolve(null) : translationFile(lang));

/** Who translated the meaning shown in a language (Pickthall for English). */
export const translatorOf = async (lang: string) => (await translation(lang))?.translator ?? 'Marmaduke Pickthall';

/** A surah's verses with the meaning in the page's language in `en` (the field every component reads). */
export async function localVerses(lang: string, n: number): Promise<Verse[]> {
  const [t, verses] = await Promise.all([translation(lang), versesOf(n)]);
  return t ? verses.map((v, i) => ({ ...v, en: t.verses[n - 1][i] })) : verses;
}

/** Every verse of a juz, grouped by surah, in reading order. */
export async function juzVerses(n: number, lang = 'en') {
  const j = JUZ[n - 1];
  const out: { surah: Surah; verses: Verse[] }[] = [];
  for (let s = j.start.s; s <= j.end.s; s++) {
    const all = await localVerses(lang, s);
    const from = s === j.start.s ? j.start.a : 1;
    const to = s === j.end.s ? j.end.a : all.length;
    out.push({ surah: SURAHS[s - 1], verses: all.slice(from - 1, to) });
  }
  return out;
}

/** Arabic numerals for verse markers: 255 → ٢٥٥ */
export const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[+d]);

/** A short plain-text excerpt for meta descriptions. */
export function excerpt(text: string, max = 155) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** A surah's name as the page's language says it: Tanzil's Arabic on the Arabic site, the transliteration elsewhere. */
/** A surah's name for a page's language: Arabic script for Arabic and Urdu readers, who search that way. */
export const nameIn = (s: Surah, lang: string) => (lang === 'ar' || lang === 'ur' ? s.arabic : s.name);

export const verseUrl = (s: Surah, a: number) => `/quran/${s.slug}/${a}`;
export const surahUrl = (s: Surah) => `/quran/${s.slug}`;

/** Full-surah recitations from mp3quran.net (copying allowed with credit). */
export const RECITERS = [
  { id: 'afs', name: 'Mishary Rashid Alafasy', server: 'https://server8.mp3quran.net/afs' },
  { id: 'shur', name: "Sa'ud ash-Shuraim", server: 'https://server7.mp3quran.net/shur' },
  { id: 'sds', name: 'Abdur-Rahman as-Sudais', server: 'https://server11.mp3quran.net/sds' },
  { id: 'husr', name: 'Mahmoud Khalil al-Husary', server: 'https://server13.mp3quran.net/husr' },
] as const;
export const audioUrl = (server: string, n: number) => `${server}/${String(n).padStart(3, '0')}.mp3`;

/** Tanzil's own Bismillah (Al-Fatihah 1:1), so the characters match the rest of its text exactly. */
export const BISMILLAH = fatihah.verses[0].ar;
const BISMILLAH_TAIL = BISMILLAH.split(' ').slice(1).join(' ');

/**
 * Tanzil's text carries the Bismillah at the start of verse 1 of every surah but Al-Fatihah (where
 * it is verse 1) and At-Tawbah (which has none). Like the printed mushaf, show it as the surah's
 * opening line and the rest as verse 1; the words themselves are unchanged. (In 95 and 97 its first
 * word carries a shadda for continuous recitation, so match on the words that follow it.)
 */
export function openingOf(surah: number, verse: Verse): { bismillah: boolean; text: string } {
  if (surah === 1 || surah === 9 || verse.a !== 1) return { bismillah: false, text: verse.ar };
  const words = verse.ar.split(' ');
  if (words.slice(1, 4).join(' ') !== BISMILLAH_TAIL) return { bismillah: false, text: verse.ar };
  return { bismillah: true, text: words.slice(4).join(' ') };
}
