import type { SQLiteDatabase } from 'expo-sqlite';

import { PICKTHALL, type TranslatedVerse } from '@/data/quran-db';
import { userDb } from '@/data/user-db';
import { createStore } from '@/utils/store';

/**
 * Translations of the meanings. Pickthall ships inside the app; the others are downloaded
 * once from the Quran.com API (all 6,236 verses) and kept offline.
 */
export type TranslationInfo = {
  id: number;
  language: string;
  name: string;
  rtl?: boolean;
  /** Translations Quran.com doesn't carry come from this JSON instead (fawazahmed0/quran-api format). */
  url?: string;
};

/** Mufti Taqi Usmani's Urdu (Aasan Tarjuma-e-Quran); not on Quran.com, so it has a local id. */
export const URDU_USMANI = 9001;

export const TRANSLATIONS: TranslationInfo[] = [
  { id: 19, language: 'English', name: 'Marmaduke Pickthall' },
  { id: 20, language: 'English', name: 'Saheeh International' },
  { id: 85, language: 'English', name: 'M.A.S. Abdel Haleem' },
  { id: 84, language: 'English', name: 'Mufti Taqi Usmani' },
  { id: 22, language: 'English', name: 'Abdullah Yusuf Ali' },
  { id: 203, language: 'English', name: 'Al-Hilali & Khan' },
  {
    id: URDU_USMANI,
    language: 'اردو · Urdu',
    name: 'Mufti Taqi Usmani',
    rtl: true,
    url: 'https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/urd-muhammadtaqiusm.min.json',
  },
  { id: 54, language: 'اردو · Urdu', name: 'Maulana Muhammad Junagarhi', rtl: true },
  { id: 234, language: 'اردو · Urdu', name: 'Fateh Muhammad Jalandhari', rtl: true },
  { id: 33, language: 'Bahasa Indonesia', name: 'Kementerian Agama RI' },
  { id: 39, language: 'Bahasa Melayu', name: 'Abdullah Muhammad Basmeih' },
  { id: 77, language: 'Türkçe', name: 'Diyanet İşleri' },
  { id: 31, language: 'Français', name: 'Muhammad Hamidullah' },
  { id: 83, language: 'Español', name: 'Sheikh Isa Garcia' },
  { id: 27, language: 'Deutsch', name: 'Frank Bubenheim & Nadeem Elyas' },
  { id: 45, language: 'Русский', name: 'Elmir Kuliev' },
  { id: 161, language: 'বাংলা · Bengali', name: 'Taisirul Quran' },
  { id: 122, language: 'हिन्दी · Hindi', name: 'Maulana Azizul Haque al-Umari' },
  { id: 135, language: 'فارسی · Persian', name: 'IslamHouse.com', rtl: true },
  { id: 153, language: 'Italiano', name: 'Hamza Roberto Piccardo' },
  { id: 126, language: 'Bosanski', name: 'Besim Korkut' },
  { id: 89, language: 'Shqip · Albanian', name: 'Sherif Ahmeti' },
  { id: 49, language: 'Kiswahili', name: 'Ali Muhsin Al-Barwani' },
  { id: 56, language: '中文 · Chinese', name: 'Ma Jian' },
  { id: 57, language: 'Transliteration', name: 'English transliteration' },
];

export const translationById = (id: number) => TRANSLATIONS.find((t) => t.id === id) ?? TRANSLATIONS[0];

/** Translations on this device, plus any being downloaded right now. */
export const translationState = createStore<{ ready: ReadonlySet<number>; downloading: ReadonlySet<number> }>({
  ready: new Set([PICKTHALL]),
  downloading: new Set(),
});

/** Reads which translations are already downloaded (call once at start-up). */
export function loadDownloadedTranslations() {
  const rows = userDb.getAllSync<{ translation: number }>('SELECT translation FROM translation_downloads');
  translationState.set((s) => ({ ...s, ready: new Set([PICKTHALL, ...rows.map((r) => r.translation)]) }));
}

const clean = (text: string) =>
  text
    .replace(/<sup[^>]*>.*?<\/sup>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Downloads a whole translation and stores it offline. */
export async function downloadTranslation(db: SQLiteDatabase, id: number) {
  const s = translationState.get();
  if (s.ready.has(id) || s.downloading.has(id)) return;
  translationState.set((x) => ({ ...x, downloading: new Set(x.downloading).add(id) }));
  try {
    const source = translationById(id).url;
    const res = await fetch(source ?? `https://api.quran.com/api/v4/quran/translations/${id}`);
    if (!res.ok) throw new Error(`Translation request failed (${res.status})`);
    // Both sources list every verse in mushaf order.
    const texts = source
      ? ((await res.json()) as { quran: { text: string }[] }).quran
      : ((await res.json()) as { translations: { text: string }[] }).translations;
    const keys = db.getAllSync<{ key: string }>('SELECT key FROM verses ORDER BY surah, ayah').map((r) => r.key);
    if (texts.length !== keys.length) throw new Error('Incomplete translation');
    userDb.withTransactionSync(() => {
      userDb.runSync('DELETE FROM translation_text WHERE translation = ?', id);
      const insert = userDb.prepareSync('INSERT INTO translation_text VALUES (?, ?, ?)');
      try {
        texts.forEach((t, i) => insert.executeSync(id, keys[i], clean(t.text)));
      } finally {
        insert.finalizeSync();
      }
      userDb.runSync('INSERT OR REPLACE INTO translation_downloads VALUES (?, ?)', id, Date.now());
    });
    translationState.set((x) => {
      const downloading = new Set(x.downloading);
      downloading.delete(id);
      return { ready: new Set(x.ready).add(id), downloading };
    });
  } catch (err) {
    translationState.set((x) => {
      const downloading = new Set(x.downloading);
      downloading.delete(id);
      return { ...x, downloading };
    });
    throw err;
  }
}

/** Removes a downloaded translation (Pickthall is built in and stays). */
export function deleteTranslation(id: number) {
  if (id === PICKTHALL) return;
  userDb.runSync('DELETE FROM translation_text WHERE translation = ?', id);
  userDb.runSync('DELETE FROM translation_downloads WHERE translation = ?', id);
  translationState.set((x) => {
    const ready = new Set(x.ready);
    ready.delete(id);
    return { ...x, ready };
  });
}

/** The chosen translation for some verses, in order (empty if it isn't downloaded yet). */
export function getTranslations(db: SQLiteDatabase, keys: readonly string[], id: number): TranslatedVerse[] {
  if (!keys.length) return [];
  const marks = keys.map(() => '?').join(',');
  const ayah = (k: string) => Number(k.split(':')[1]);
  if (id === PICKTHALL) {
    const rows = db.getAllSync<{ verse_key: string; text: string }>(
      `SELECT verse_key, text FROM translations WHERE translation = ? AND verse_key IN (${marks})`,
      id,
      ...keys,
    );
    const map = new Map(rows.map((r) => [r.verse_key, r.text]));
    return keys.filter((k) => map.has(k)).map((k) => ({ k, n: ayah(k), t: map.get(k)! }));
  }
  const rows = userDb.getAllSync<{ verse_key: string; text: string }>(
    `SELECT verse_key, text FROM translation_text WHERE translation = ? AND verse_key IN (${marks})`,
    id,
    ...keys,
  );
  const map = new Map(rows.map((r) => [r.verse_key, r.text]));
  return keys.filter((k) => map.has(k)).map((k) => ({ k, n: ayah(k), t: map.get(k)! }));
}

/** Keys of the verses that start on a page, in order. */
export function pageVerseKeys(db: SQLiteDatabase, page: number): string[] {
  return db
    .getAllSync<{ key: string }>('SELECT key FROM verses WHERE page = ? ORDER BY surah, ayah', page)
    .map((r) => r.key);
}
