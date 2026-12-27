// Integrity checks for the bundled Quran database (assets/db/quran.db).
//   npm run test:data
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { normalizeArabic } from './lib/arabic-normalize.mjs';

const db = new DatabaseSync('assets/db/quran.db', { readOnly: true });
const one = (sql, ...args) => db.prepare(sql).get(...args);
const all = (sql, ...args) => db.prepare(sql).all(...args);

test('has the whole Quran', () => {
  assert.equal(one('SELECT COUNT(*) n FROM surahs').n, 114);
  assert.equal(one('SELECT COUNT(*) n FROM pages').n, 604);
  assert.equal(one('SELECT COUNT(*) n FROM verses').n, 6236);
  assert.equal(one('SELECT SUM(verses) n FROM surahs').n, 6236);
});

test('every surah has exactly one header and the right basmala', () => {
  const headers = all("SELECT surah, COUNT(*) c FROM lines WHERE type = 'surah' GROUP BY surah");
  assert.equal(headers.length, 114);
  assert.ok(headers.every((h) => h.c === 1));
  const basmala = new Set(all("SELECT surah FROM lines WHERE type = 'basmala'").map((r) => r.surah));
  assert.equal(basmala.size, 112);
  assert.ok(!basmala.has(1), 'Al-Fatihah opens with the basmala as verse 1');
  assert.ok(!basmala.has(9), 'At-Tawbah has no basmala');
  assert.equal(one('SELECT COUNT(*) n FROM surah_headers').n, 114);
});

test('every page line is filled, in order, with no gaps', () => {
  for (const { page, line_count } of all('SELECT page, line_count FROM pages')) {
    const lines = all('SELECT line FROM lines WHERE page = ? ORDER BY line', page).map((r) => r.line);
    assert.deepEqual(lines, Array.from({ length: line_count }, (_, i) => i + 1), `page ${page}`);
    assert.equal(line_count, page <= 2 ? lines.length : 15, `page ${page} line count`);
  }
});

test('each verse has exactly one end-of-verse marker and a translation', () => {
  assert.equal(one('SELECT COUNT(*) n FROM words WHERE is_end = 1').n, 6236);
  const missing = one(
    'SELECT COUNT(*) n FROM verses v LEFT JOIN translations t ON t.verse_key = v.key AND t.translation = 19 WHERE t.text IS NULL',
  ).n;
  assert.equal(missing, 0);
});

test('words read in order across the whole mushaf', () => {
  const rows = all('SELECT seq, page FROM words ORDER BY seq');
  for (let i = 1; i < rows.length; i++) {
    assert.ok(rows[i].page >= rows[i - 1].page, `word ${rows[i].seq} goes back a page`);
  }
});

test('known pages start where the printed mushaf starts', () => {
  assert.equal(one('SELECT first_verse f FROM pages WHERE page = 1').f, '1:1');
  assert.equal(one('SELECT first_verse f FROM pages WHERE page = 2').f, '2:1');
  assert.equal(one('SELECT first_verse f FROM pages WHERE page = 604').f, '112:1');
  assert.equal(one('SELECT juz j FROM pages WHERE page = 22').j, 2);
});

test('verses are searchable the way people type Arabic', () => {
  const find = (q) => all('SELECT key FROM verses WHERE text_search LIKE ?', `%${normalizeArabic(q)}%`).map((r) => r.key);
  assert.ok(find('بسم الله الرحمن الرحيم').includes('1:1'));
  assert.ok(find('ذلك الكتاب لا ريب فيه').includes('2:2'));
  assert.ok(find('قُلْ هُوَ اللَّهُ أَحَدٌ').includes('112:1'));
  assert.ok(find('اياك نعبد').includes('1:5'), 'hamza on alef is optional');
  assert.equal(one("SELECT COUNT(*) n FROM verses WHERE text_search = ''").n, 0);
});
