// Adds the Wikidata mosques that have a photo (P18) to the Cloudflare D1 database, so each photo is tied
// to its own mosque by an exact link. Rows are source 'wikidata' with place_id 'wikidata:<Q-id>'.
//   1. Query: scripts/mosques-wikidata.rq at https://query.wikidata.org (saved as .mosques/wikidata/raw.json)
//   2. node scripts/mosques-load-wikidata.mjs        (DRY=1 to only count)
// Where the database already has the same mosque (from Overture or OpenStreetMap), the Wikidata row
// replaces that copy; a copy that already has a photo is kept and the Wikidata mosque is skipped.
// Left out: other religions or branches, closed, ruined or destroyed mosques, the countries held back
// (mostly Shia or Ibadi mosques with ordinary names), the name rules, and, for mosques we don't already
// have, names that point to a monument rather than a working mosque.
import { readFileSync } from 'node:fs';

import { PRAYER_ROOM, d1Rows, geohash, lightVerdict, mapsLink, nameVerdict, nearIndex, q, upload } from './mosques-common.mjs';

const HELD_BACK = new Set('IR IQ AZ BH LB OM YE KW'.split(' '));
const LIGHT = new Set('MY ID BN TR EG MA TN DZ LY SD SO DJ KM MR SN GM GN ML NE BF TD SL JO PS AL XK BA KZ KG UZ TJ TM MV'.split(' '));
const ISLAM = new Set(['Q432', 'Q483654']); // Islam, Sunni Islam
const IN_USE = 'Q55654238';
const MONUMENT = /\b(old|former|ancient|ruins?|museum|complex|k(ü|u)lliye|medrese|madrasa|madrasah|t(ü|u)rbe|tomb|mausoleum|eski)\b/i;

// One entry per mosque (the query gives one line per label).
const items = new Map();
for (const b of JSON.parse(readFileSync(new URL('../.mosques/wikidata/raw.json', import.meta.url), 'utf8')).results.bindings) {
  const id = b.item.value.split('/').pop();
  const e = items.get(id) ?? { id, names: [], rel: new Set(), use: new Set() };
  if (b.name && !e.names.includes(b.name.value)) e.names.push(b.name.value);
  e.cc = b.cc?.value ?? e.cc;
  e.coord = b.coord.value;
  if (b.ended) e.ended = true;
  for (const r of (b.religions?.value ?? '').split(',').filter(Boolean)) e.rel.add(r.split('/').pop());
  for (const u of (b.uses?.value ?? '').split(',').filter(Boolean)) e.use.add(u.split('/').pop());
  items.set(id, e);
}

const photographed = new Set(d1Rows('SELECT DISTINCT place_id FROM mosque_photos').map((r) => r.place_id));
const byCountry = new Map();
for (const r of d1Rows("SELECT place_id, name, lat, lng, country FROM mosques WHERE source <> 'wikidata'")) {
  if (!byCountry.has(r.country)) byCountry.set(r.country, []);
  byCountry.get(r.country).push(r);
}
const indexes = new Map();
const now = Date.now();
const rows = [];
const blocked = [];
const removed = [];
const counts = {};
const count = (k) => (counts[k] = (counts[k] ?? 0) + 1);

for (const e of items.values()) {
  const id = `wikidata:${e.id}`;
  const name = e.names[0] ?? '';
  const at = e.coord.match(/^Point\(([-\d.eE+]+) ([-\d.eE+]+)\)$/);
  if (!e.cc || !at) { count('no country or position'); continue; }
  if (HELD_BACK.has(e.cc)) { count('country held back'); continue; }
  if ([...e.rel].some((r) => !ISLAM.has(r))) {
    blocked.push(`(${q(id)}, ${q(name)}, 'other_religion', ${now})`);
    count('another religion or branch');
    continue;
  }
  if (e.ended || [...e.use].some((u) => u !== IN_USE)) { count('closed, ruined or destroyed'); continue; }
  const why = (LIGHT.has(e.cc) ? lightVerdict : nameVerdict)(...e.names);
  if (why) {
    blocked.push(`(${q(id)}, ${q(name)}, ${q(why)}, ${now})`);
    count(`name: ${why}`);
    continue;
  }
  const [lng, lat] = at.slice(1).map(Number);
  const place = { name, lat, lng };
  if (!indexes.has(e.cc)) indexes.set(e.cc, nearIndex(byCountry.get(e.cc) ?? [], true, true));
  const same = indexes.get(e.cc).find(place);
  if (same && photographed.has(same.place_id)) { count('we have it, with a photo already'); continue; }
  if (same) {
    removed.push(same.place_id);
    count('replaces our copy');
  } else if (MONUMENT.test(e.names.join(' '))) {
    count('new, but named like a monument');
    continue;
  } else count('new mosque');
  const kind = PRAYER_ROOM.test(name) ? 'prayer_room' : 'mosque';
  rows.push(`(${q(id)}, ${q(name)}, NULL, ${lat.toFixed(6)}, ${lng.toFixed(6)}, ${q(kind)}, ${q(geohash(lat, lng))}, ${q(e.cc)}, ${q(mapsLink(lat, lng))}, ${now}, 'wikidata')`);
}

console.log(`Wikidata mosques with a photo: ${items.size.toLocaleString()}; adding ${rows.length.toLocaleString()}`);
for (const [k, v] of Object.entries(counts).sort((a, b) => b[1] - a[1])) console.log(`   ${k}: ${v.toLocaleString()}`);
if (!process.env.DRY) upload('wikidata', rows, blocked, removed);
