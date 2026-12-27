// Loads the Overture Maps mosques read by scripts/mosques-overture.sql (.mosques/overture/world.json) into
// the Cloudflare D1 database, Sunni mosques only; the others go to mosque_blocklist with the reason.
// Rows are source 'overture' with place_id 'overture:<id>' (credit: "© Overture Maps Foundation").
// Left out: places Overture is unsure of (confidence below MIN_CONFIDENCE), mosques the database already
// has from OpenStreetMap, and second records of the same mosque within Overture (the surer one is kept).
//   node scripts/mosques-load-overture.mjs US GB DE …
import { readFileSync } from 'node:fs';

import { PRAYER_ROOM, d1Rows, geohash, lightVerdict, mapsLink, nameVerdict, nearIndex, q, upload } from './mosques-common.mjs';

const MIN_CONFIDENCE = 0.5;
// Countries with (almost) no Shia, Ahmadi or Ismaili mosques, judged by lightVerdict.
const LIGHT = new Set('MY ID BN TR EG MA TN DZ LY SD SO DJ KM MR SN GM GN ML NE BF TD SL JO PS AL XK BA KZ KG UZ TJ TM MV'.split(' '));
const RELEASE = Date.parse('2026-09-23');
const world = JSON.parse(readFileSync(new URL('../.mosques/overture/world.json', import.meta.url), 'utf8'));

// Countries with OpenStreetMap rows to check against (asked once, not per country).
const withOsm = new Set(d1Rows("SELECT DISTINCT country FROM mosques WHERE source = 'osm'").map((r) => r.country));

for (const cc of process.argv.slice(2)) {
  // The surest records first, so a duplicate is always the weaker one.
  const places = world.filter((p) => p.country === cc).sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0));
  const osm = nearIndex(withOsm.has(cc) ? d1Rows(`SELECT name, lat, lng FROM mosques WHERE country = '${cc}' AND source = 'osm'`) : [], true);
  // Overture merges several providers, so its own second records are also matched like two sources.
  const kept = nearIndex([], true);
  const rows = [];
  const blocked = [];
  const removed = [];
  const reasons = {};
  let unsure = 0;
  let inOsm = 0;
  let twice = 0;
  for (const p of places) {
    const id = `overture:${p.id}`;
    const name = p.name ?? '';
    const why = LIGHT.has(cc) ? lightVerdict(name) : nameVerdict(name);
    if (why) {
      blocked.push(`(${q(id)}, ${q(name)}, ${q(why)}, ${RELEASE})`);
      reasons[why] = (reasons[why] ?? 0) + 1;
      continue;
    }
    // Rows from an earlier load that are now left out are deleted, so loading again tidies the table.
    if ((p.confidence ?? 0) < MIN_CONFIDENCE) {
      unsure++;
      removed.push(id);
      continue;
    }
    if (osm.find(p)) {
      inOsm++;
      removed.push(id);
      continue;
    }
    if (kept.find(p)) {
      twice++;
      removed.push(id);
      continue;
    }
    kept.add(p);
    const address = [p.street, p.city, [p.region, p.postcode].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null;
    const kind = PRAYER_ROOM.test(name) ? 'prayer_room' : 'mosque';
    rows.push(
      `(${q(id)}, ${q(name)}, ${q(address)}, ${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}, ${q(kind)}, ${q(geohash(p.lat, p.lng))}, ${q(cc)}, ${q(mapsLink(p.lat, p.lng))}, ${RELEASE}, 'overture')`,
    );
  }
  const why = Object.entries(reasons).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
  console.log(`${cc}: ${places.length.toLocaleString()} in Overture, ${rows.length.toLocaleString()} new Sunni mosques added`);
  console.log(`   already in the database from OpenStreetMap ${inOsm}, recorded twice ${twice}, too uncertain ${unsure}, left out ${blocked.length} (${why})`);
  if (process.env.DRY) continue;
  upload(`overture-${cc}`, rows, blocked, removed);
}
