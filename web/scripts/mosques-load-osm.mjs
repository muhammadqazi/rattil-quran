// Loads the OpenStreetMap mosques downloaded by scripts/mosques-osm.mjs into the Cloudflare D1 database
// (rattil-mosques), keeping Sunni mosques only. Excluded places go into mosque_blocklist with the reason.
// Rows are source 'osm' with place_id 'osm:<type>/<id>'; showing them needs "© OpenStreetMap contributors".
//   node scripts/mosques-load-osm.mjs [CC ...]    default: every downloaded country
import { readdirSync, readFileSync, rmSync } from 'node:fs';

import { PRAYER_ROOM, d1Rows, geohash, mapsLink, nameVerdict, nearIndex, q, upload } from './mosques-common.mjs';

const dir = new URL('../.mosques/', import.meta.url).pathname;
rmSync(`${dir}sql/`, { recursive: true, force: true });

// ---- Which places to keep ------------------------------------------------------------------------
// Every place downloaded is tagged religion=muslim. OpenStreetMap often also records its branch
// (denomination); those not Sunni are left out (other values, like an old "anglican" left on a former
// church that is now a mosque, are ignored). Places
// without one are judged by their name, on whole words, so "Rashida Masjid" isn't taken for "Shia".
const NOT_SUNNI_DENOMINATION = /shi|ahmad|ismail|alev|alaw|ibad|bohra|dawoodi|zaid|twelver|druze|qadian/i;
function verdict(tags) {
  const denom = tags.denomination ?? '';
  if (NOT_SUNNI_DENOMINATION.test(denom)) return /ahmad|qadian/i.test(denom) ? 'ahmadiyya' : /ismail|bohra|dawoodi/i.test(denom) ? 'ismaili' : 'shia';
  return nameVerdict(tags.name, tags['name:en'], tags['name:ar'], tags['name:ur'], tags.official_name, tags.alt_name);
}

const address = (t) => {
  const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
  return [street, t['addr:city'] ?? t['addr:town'] ?? t['addr:village'], t['addr:postcode']].filter(Boolean).join(', ') || null;
};

// Mosques that already have a photo are never dropped as a second record.
const photographed = new Set(d1Rows('SELECT DISTINCT place_id FROM mosque_photos').map((r) => r.place_id));

const wanted = process.argv.slice(2);
const files = readdirSync(`${dir}osm/`).filter((f) => f.endsWith('.json') && (!wanted.length || wanted.includes(f.slice(0, 2))));
let totalKept = 0;
let totalOut = 0;
for (const f of files) {
  const { elements, downloaded } = JSON.parse(readFileSync(`${dir}osm/${f}`, 'utf8'));
  const cc = f.slice(0, 2);
  const at = Date.parse(downloaded ?? '') || Date.now();
  const rows = [];
  const blocked = [];
  const removed = [];
  const reasons = {};
  // A mosque is often mapped twice (a point and its building): photographed, named ones, then buildings, first.
  const rank = (e) => (photographed.has(`osm:${e.type}/${e.id}`) ? 0 : 4) + (e.tags?.name ? 0 : 2) + (e.type === 'node' ? 1 : 0);
  elements.sort((a, b) => rank(a) - rank(b));
  const kept = nearIndex([]);
  let twice = 0;
  for (const e of elements) {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat;
    const lng = e.lon ?? e.center?.lon;
    if (lat === undefined || lng === undefined) continue;
    const id = `osm:${e.type}/${e.id}`;
    const name = t.name ?? t['name:en'] ?? '';
    const why = verdict(t);
    if (why) {
      blocked.push(`(${q(id)}, ${q(name)}, ${q(why)}, ${at})`);
      reasons[why] = (reasons[why] ?? 0) + 1;
      continue;
    }
    const place = { name, lat, lng };
    if (!photographed.has(id) && kept.find(place)) {
      twice++;
      removed.push(id);
      continue;
    }
    kept.add(place);
    const kind = PRAYER_ROOM.test(name) ? 'prayer_room' : 'mosque';
    rows.push(`(${q(id)}, ${q(name)}, ${q(address(t))}, ${lat.toFixed(6)}, ${lng.toFixed(6)}, ${q(kind)}, ${q(geohash(lat, lng))}, ${q(cc)}, ${q(mapsLink(lat, lng))}, ${at}, 'osm')`);
  }
  const why = Object.entries(reasons).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
  console.log(`${cc}: ${rows.length.toLocaleString()} Sunni mosques kept, ${twice} mapped twice, ${blocked.length} left out (${why})`);
  if (process.env.DRY) continue;
  upload(`osm-${cc}`, rows, blocked, removed);
  totalKept += rows.length;
  totalOut += blocked.length;
}
console.log(`\nDone: ${totalKept.toLocaleString()} mosques in the database, ${totalOut} left out (in mosque_blocklist).`);
