import { deleteDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

/**
 * Read access to the bundled offline Quran database (built by scripts/build-quran-db.mjs).
 * The file name carries the data version so an app update with new data replaces the old copy.
 */
export const QURAN_DB_NAME = 'quran-v3.db';

/** Copies of earlier data versions left on the device by previous app versions. */
const SUPERSEDED_DB_NAMES = ['quran-v1.db', 'quran-v2.db'];

/** Frees the space taken by superseded copies of the Quran database (each ~15 MB). */
export function deleteSupersededQuranDbs() {
  for (const name of SUPERSEDED_DB_NAMES) deleteDatabaseAsync(name).catch(() => {});
}
export const QURAN_DB_ASSET = require('@/assets/db/quran.db');

/**
 * SQLiteProvider props. The provider closes and reopens the database whenever these change
 * identity, so they live here (a module that's evaluated once) and never change: a re-render
 * must never swap the database out from under the screens reading it.
 */
export const QURAN_DB_SOURCE = { assetId: QURAN_DB_ASSET };
/**
 * Each provider gets its own connection: when the tree remounts (e.g. a development reload),
 * the old provider closes its connection without closing the one the new provider just opened.
 */
export const QURAN_DB_OPTIONS = { useNewConnection: true };
export const initQuranDb = async () => deleteSupersededQuranDbs();

export const TOTAL_PAGES = 604;
export const PICKTHALL = 19;

export type Surah = {
  number: number;
  name: string;
  nameArabic: string;
  meaning: string;
  revelation: 'makkah' | 'madinah';
  verses: number;
  pageStart: number;
  pageEnd: number;
};

export type SurahHeaderArt = { viewBox: [number, number, number, number]; frame: string; name: string };

/** A word on the page: glyph code, verse key, verse-end marker, and its 1-based position in the verse. */
export type PageWord = { c: string; k: string; e: boolean; p: number };
export type PageLine =
  | { line: number; type: 'surah'; surah: number }
  | { line: number; type: 'basmala'; surah: number }
  | { line: number; type: 'text'; words: PageWord[] };

export type MushafPageData = {
  page: number;
  juz: number;
  /** Surahs whose header appears on this page, keyed by number. */
  surahs: Record<number, Surah>;
  headers: Record<number, SurahHeaderArt>;
  /** The surah the page's first verse belongs to (for running heads). */
  currentSurah: Surah;
  lines: PageLine[];
};

export type TranslatedVerse = { k: string; n: number; t: string };

type SurahRow = {
  number: number;
  name: string;
  name_arabic: string;
  meaning: string;
  revelation: 'makkah' | 'madinah';
  verses: number;
  page_start: number;
  page_end: number;
};

const toSurah = (r: SurahRow): Surah => ({
  number: r.number,
  name: r.name,
  nameArabic: r.name_arabic,
  meaning: r.meaning,
  revelation: r.revelation,
  verses: r.verses,
  pageStart: r.page_start,
  pageEnd: r.page_end,
});

export function getSurahs(db: SQLiteDatabase): Surah[] {
  return db.getAllSync<SurahRow>('SELECT * FROM surahs ORDER BY number').map(toSurah);
}

export function getSurah(db: SQLiteDatabase, n: number): Surah {
  const row = db.getFirstSync<SurahRow>('SELECT * FROM surahs WHERE number = ?', n);
  if (!row) throw new Error(`Surah ${n} not found`);
  return toSurah(row);
}

export function getHeader(db: SQLiteDatabase, n: number): SurahHeaderArt {
  const row = db.getFirstSync<{ view_box: string; frame: string; name: string }>(
    'SELECT view_box, frame, name FROM surah_headers WHERE surah = ?',
    n,
  );
  if (!row) throw new Error(`Header for surah ${n} not found`);
  return {
    viewBox: row.view_box.split(' ').map(Number) as SurahHeaderArt['viewBox'],
    frame: row.frame,
    name: row.name,
  };
}

/** Everything needed to draw one mushaf page, in reading order. */
export function getPage(db: SQLiteDatabase, page: number): MushafPageData {
  const meta = db.getFirstSync<{ juz: number; first_verse: string }>(
    'SELECT juz, first_verse FROM pages WHERE page = ?',
    page,
  );
  if (!meta) throw new Error(`Page ${page} not found`);

  const lineRows = db.getAllSync<{ line: number; type: PageLine['type']; surah: number | null }>(
    'SELECT line, type, surah FROM lines WHERE page = ? ORDER BY line',
    page,
  );
  const wordRows = db.getAllSync<{ line: number; code: string; verse_key: string; is_end: number; position: number }>(
    'SELECT line, code, verse_key, is_end, position FROM words WHERE page = ? ORDER BY seq',
    page,
  );

  const wordsByLine = new Map<number, PageWord[]>();
  for (const w of wordRows) {
    if (!wordsByLine.has(w.line)) wordsByLine.set(w.line, []);
    wordsByLine.get(w.line)!.push({ c: w.code, k: w.verse_key, e: w.is_end === 1, p: w.position });
  }

  const surahs: Record<number, Surah> = {};
  const headers: Record<number, SurahHeaderArt> = {};
  const lines: PageLine[] = lineRows.map((r) => {
    if (r.type === 'text') return { line: r.line, type: 'text', words: wordsByLine.get(r.line) ?? [] };
    const n = r.surah!;
    if (r.type === 'surah') {
      surahs[n] = getSurah(db, n);
      headers[n] = getHeader(db, n);
    }
    return { line: r.line, type: r.type, surah: n };
  });

  const firstSurah = Number(meta.first_verse.split(':')[0]);
  return {
    page,
    juz: meta.juz,
    surahs,
    headers,
    currentSurah: surahs[firstSurah] ?? getSurah(db, firstSurah),
    lines,
  };
}

/** The basmala drawn with page 1's font (it is verse 1:1), reused above every surah but 1 and 9. */
export function getBasmalaCodes(db: SQLiteDatabase): string {
  return db
    .getAllSync<{ code: string }>("SELECT code FROM words WHERE verse_key = '1:1' AND is_end = 0 ORDER BY seq")
    .map((r) => r.code)
    .join('');
}

/** Translation of every verse that starts on this page, in order. */
export function getPageTranslation(db: SQLiteDatabase, page: number, translation = PICKTHALL): TranslatedVerse[] {
  return db
    .getAllSync<{ key: string; ayah: number; text: string }>(
      `SELECT v.key, v.ayah, t.text FROM verses v
       JOIN translations t ON t.verse_key = v.key AND t.translation = ?
       WHERE v.page = ? ORDER BY v.surah, v.ayah`,
      translation,
      page,
    )
    .map((r) => ({ k: r.key, n: r.ayah, t: r.text }));
}

/** Lightweight info for chrome and running heads: the page's juz and the surah it opens in. */
export function getPageSummary(db: SQLiteDatabase, page: number): { juz: number; surah: Surah } {
  const meta = db.getFirstSync<{ juz: number; first_verse: string }>(
    'SELECT juz, first_verse FROM pages WHERE page = ?',
    page,
  );
  if (!meta) throw new Error(`Page ${page} not found`);
  return { juz: meta.juz, surah: getSurah(db, Number(meta.first_verse.split(':')[0])) };
}

export type JuzStart = { juz: number; page: number; verseKey: string; surahName: string };

/** Where each of the 30 juz begins. */
export function getJuzStarts(db: SQLiteDatabase): JuzStart[] {
  return db
    .getAllSync<{ juz: number; page: number; first_verse: string; name: string }>(
      `SELECT p.juz, p.page, p.first_verse, s.name FROM pages p
       JOIN surahs s ON s.number = CAST(substr(p.first_verse, 1, instr(p.first_verse, ':') - 1) AS INTEGER)
       WHERE p.page = (SELECT MIN(page) FROM pages WHERE juz = p.juz)
       ORDER BY p.juz`,
    )
    .map((r) => ({ juz: r.juz, page: r.page, verseKey: r.first_verse, surahName: r.name }));
}

export type VerseDetail = {
  key: string;
  surah: Surah;
  ayah: number;
  page: number;
  juz: number;
  /** Uthmani text, for copying and sharing. */
  text: string;
  translation: string;
  /** The verse's glyphs with the page each is drawn from (a verse can cross a page turn). */
  glyphs: { page: number; code: string }[];
};

export function getVerse(db: SQLiteDatabase, key: string, translation = PICKTHALL): VerseDetail {
  const row = db.getFirstSync<{ surah: number; ayah: number; page: number; juz: number; text: string; tr: string | null }>(
    `SELECT v.surah, v.ayah, v.page, v.juz, v.text, t.text AS tr FROM verses v
     LEFT JOIN translations t ON t.verse_key = v.key AND t.translation = ?
     WHERE v.key = ?`,
    translation,
    key,
  );
  if (!row) throw new Error(`Verse ${key} not found`);
  const glyphs = db.getAllSync<{ page: number; code: string }>(
    'SELECT page, code FROM words WHERE verse_key = ? ORDER BY seq',
    key,
  );
  return {
    key,
    surah: getSurah(db, row.surah),
    ayah: row.ayah,
    page: row.page,
    juz: row.juz,
    text: row.text,
    translation: row.tr ?? '',
    glyphs,
  };
}

export type SearchHit = { key: string; surah: number; surahName: string; ayah: number; page: number; text: string };

/**
 * Verses matching a query: Arabic queries match the vowel-free standard spelling (pass it
 * already normalised), anything else matches the translation. Results are in mushaf order.
 */
export function searchVerses(
  db: SQLiteDatabase,
  query: string,
  arabic: boolean,
  limit = 200,
  translation = PICKTHALL,
): SearchHit[] {
  const like = `%${query.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const where = arabic ? "v.text_search LIKE ? ESCAPE '\\'" : "t.text LIKE ? ESCAPE '\\'";
  return db
    .getAllSync<{ key: string; surah: number; name: string; ayah: number; page: number; text: string }>(
      `SELECT v.key, v.surah, s.name, v.ayah, v.page, ${arabic ? 'v.text' : 't.text'} AS text
       FROM verses v
       JOIN surahs s ON s.number = v.surah
       LEFT JOIN translations t ON t.verse_key = v.key AND t.translation = ?
       WHERE ${where}
       ORDER BY v.surah, v.ayah LIMIT ?`,
      translation,
      like,
      limit,
    )
    .map((r) => ({ key: r.key, surah: r.surah, surahName: r.name, ayah: r.ayah, page: r.page, text: r.text }));
}

/** `2:255` style reference, or `null` when the text isn't one. */
export function parseVerseRef(db: SQLiteDatabase, text: string): { key: string; page: number } | null {
  const m = /^\s*(\d{1,3})\s*[:：.]\s*(\d{1,3})\s*$/.exec(text);
  if (!m) return null;
  const key = `${Number(m[1])}:${Number(m[2])}`;
  const row = db.getFirstSync<{ page: number }>('SELECT page FROM verses WHERE key = ?', key);
  return row ? { key, page: row.page } : null;
}

/** The page a verse starts on. */
export function getVersePage(db: SQLiteDatabase, key: string): number {
  return db.getFirstSync<{ page: number }>('SELECT page FROM verses WHERE key = ?', key)?.page ?? 1;
}

/** The first verse that starts on a page (pages can open mid-verse). */
export function getPageFirstVerse(db: SQLiteDatabase, page: number): string {
  return (
    db.getFirstSync<{ key: string }>('SELECT key FROM verses WHERE page = ? ORDER BY surah, ayah LIMIT 1', page)?.key ??
    db.getFirstSync<{ first_verse: string }>('SELECT first_verse FROM pages WHERE page = ?', page)?.first_verse ??
    '1:1'
  );
}
