// Qatar's mosques from the Ministry of Endowments and Islamic Affairs (Awqaf) list "إحداثيات مواقع
// مساجد قطر" (March 2024): 1,311 mosques, each with its official name, area and exact position. The
// rows were taken from the PDF (names the PDF's text layer had scrambled were repaired, mosque 161's
// corrupted latitude restored from its digits) into .mosques/qatar-awqaf/mosques-2024-03.json.
//
// Source 'qa-awqaf', place_id 'qa-awqaf:<the list's number>'. A mosque we already have within 60 m
// is the same one: without a photo it gives way to the official entry; with a photo it is kept and
// the official duplicate skipped (photographed mosques are never dropped).
//
// Run: node scripts/mosques-load-qatar-awqaf.mjs [--apply]   (without --apply it only writes the SQL)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { geohash, KEEP_STAFF_CHANGES } from './mosques-common.mjs';

const here = new URL('..', import.meta.url).pathname;
const list = JSON.parse(readFileSync(`${here}.mosques/qatar-awqaf/mosques-2024-03.json`, 'utf8'));
const d1 = (sql) =>
  JSON.parse(execFileSync('npx', ['wrangler', 'd1', 'execute', 'rattil-mosques', '--remote', '--json', '--command', sql], { cwd: here, encoding: 'utf8', maxBuffer: 1 << 28 }))[0].results;

const existing = d1(`SELECT m.place_id, m.name, m.lat, m.lng, m.source, EXISTS (SELECT 1 FROM mosque_photos p WHERE p.place_id = m.place_id) AS photo
  FROM mosques m WHERE m.country = 'QA' AND m.source <> 'qa-awqaf'`);

const rad = (d) => (d * Math.PI) / 180;
const metres = (a, b) => Math.hypot(rad(b.lng - a.lng) * Math.cos(rad((a.lat + b.lat) / 2)), rad(b.lat - a.lat)) * 6371000;

const drop = new Set(); // existing rows the official entry replaces
const skip = new Set(); // official entries already here with a photo
for (const e of existing) {
  let best = null;
  for (const m of list) {
    const d = metres(e, m);
    if (d <= 60 && (!best || d < best.d)) best = { m, d };
  }
  if (!best) continue;
  if (e.photo) skip.add(best.m.n);
  else drop.add(e.place_id);
}

const q = (v) => (v === null ? 'NULL' : `'${String(v).replaceAll("'", "''")}'`);
const now = Date.now();
const lines = [...drop].map((id) => `DELETE FROM mosques WHERE place_id = ${q(id)} AND hidden_at IS NULL AND edited_at IS NULL;`);
for (const m of list) {
  if (skip.has(m.n)) continue;
  lines.push(
    `INSERT INTO mosques (place_id, name, address, lat, lng, kind, cell, country, google_maps_url, fetched_at, source) VALUES (` +
      `${q(`qa-awqaf:${m.n}`)}, ${q(m.name)}, ${q(m.area)}, ${m.lat}, ${m.lng}, 'mosque', ${q(geohash(m.lat, m.lng))}, 'QA', ` +
      `${q(`https://maps.google.com/?q=${m.lat},${m.lng}`)}, ${now}, 'qa-awqaf') ${KEEP_STAFF_CHANGES};`,
  );
}
mkdirSync(`${here}.mosques/sql`, { recursive: true });
const file = `${here}.mosques/sql/qatar-awqaf.sql`;
writeFileSync(file, lines.join('\n') + '\n');
console.log(`existing QA ${existing.length}; replaced ${drop.size}; kept for their photo ${skip.size}; official rows ${list.length - skip.size}; SQL ${file}`);
if (process.argv.includes('--apply')) {
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'rattil-mosques', '--remote', '--yes', '--file', file], { cwd: here, stdio: 'inherit' });
}
