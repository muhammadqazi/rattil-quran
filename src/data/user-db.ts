import { openDatabaseSync } from 'expo-sqlite';
import { useSyncExternalStore } from 'react';

/**
 * The reader's own data (notes, cached tafsir and other downloaded texts), kept apart from
 * the bundled Quran database so app updates never touch it.
 */
const db = openDatabaseSync('user.db');

const MIGRATIONS: string[] = [
  `CREATE TABLE notes (verse_key TEXT PRIMARY KEY, text TEXT NOT NULL, updated_at INTEGER NOT NULL);
   CREATE TABLE text_cache (source TEXT NOT NULL, item TEXT NOT NULL, body TEXT NOT NULL, fetched_at INTEGER NOT NULL,
     PRIMARY KEY (source, item));`,
  `CREATE TABLE translation_text (translation INTEGER NOT NULL, verse_key TEXT NOT NULL, text TEXT NOT NULL,
     PRIMARY KEY (translation, verse_key));
   CREATE TABLE translation_downloads (translation INTEGER PRIMARY KEY, downloaded_at INTEGER NOT NULL);`,
];

(function migrate() {
  db.execSync('PRAGMA journal_mode = WAL');
  const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.withTransactionSync(() => {
      db.execSync(MIGRATIONS[v]);
      db.execSync(`PRAGMA user_version = ${v + 1}`);
    });
  }
})();

export const userDb = db;

// ---- Notes -------------------------------------------------------------------------------

export type Note = { verseKey: string; text: string; updatedAt: number };

let notesVersion = 0;
const noteListeners = new Set<() => void>();
const subscribeNotes = (l: () => void) => {
  noteListeners.add(l);
  return () => {
    noteListeners.delete(l);
  };
};
const notesChanged = () => {
  notesVersion++;
  noteListeners.forEach((l) => l());
};

export function getNote(verseKey: string): string {
  return db.getFirstSync<{ text: string }>('SELECT text FROM notes WHERE verse_key = ?', verseKey)?.text ?? '';
}

export function saveNote(verseKey: string, text: string) {
  const trimmed = text.trim();
  if (trimmed) {
    db.runSync(
      'INSERT INTO notes VALUES (?, ?, ?) ON CONFLICT(verse_key) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at',
      verseKey,
      trimmed,
      Date.now(),
    );
  } else {
    db.runSync('DELETE FROM notes WHERE verse_key = ?', verseKey);
  }
  notesChanged();
}

export function getNotes(): Note[] {
  return db
    .getAllSync<{ verse_key: string; text: string; updated_at: number }>('SELECT * FROM notes ORDER BY updated_at DESC')
    .map((r) => ({ verseKey: r.verse_key, text: r.text, updatedAt: r.updated_at }));
}

/** Re-renders when any note changes; returns a counter to use as a memo dependency. */
export function useNotesVersion() {
  return useSyncExternalStore(subscribeNotes, () => notesVersion);
}

// ---- Downloaded text cache ---------------------------------------------------------------

export function getCachedText(source: string, item: string): string | null {
  return db.getFirstSync<{ body: string }>('SELECT body FROM text_cache WHERE source = ? AND item = ?', source, item)?.body ?? null;
}

export function setCachedText(source: string, item: string, body: string) {
  db.runSync(
    'INSERT OR REPLACE INTO text_cache VALUES (?, ?, ?, ?)',
    source,
    item,
    body,
    Date.now(),
  );
}

/** How much downloaded text (tafsir, hadith, recitation details) is stored offline. */
export function textCacheStats(): { items: number; bytes: number } {
  const row = db.getFirstSync<{ items: number; bytes: number | null }>(
    "SELECT COUNT(*) AS items, SUM(LENGTH(CAST(body AS BLOB))) AS bytes FROM text_cache WHERE source != 'catalog'",
  );
  return { items: row?.items ?? 0, bytes: row?.bytes ?? 0 };
}

/** Removes downloaded texts (they download again when opened). Notes are kept. */
export function clearTextCache() {
  db.runSync("DELETE FROM text_cache WHERE source != 'catalog'");
}
