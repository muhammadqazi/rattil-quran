// Downloads the mosques OpenStreetMap knows of, country by country, into .mosques/osm/<CC>.json (free,
// no Google credit). They show where mosques are, so Google is searched only in the map squares that
// have one. Already downloaded countries are kept. The US is fetched a state at a time (one query for
// the whole country is too big for the public server); it is fetched in rectangles instead.
//   node scripts/mosques-osm.mjs [CC ...]     default: the countries where Muslims are a minority
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const MINORITY = ['GB', 'IE', 'US', 'CA', 'AU', 'NZ', 'DE', 'FR', 'NL', 'BE', 'SE', 'NO', 'DK', 'ES', 'IT', 'AT', 'CH'];
const STATES = `AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY`.split(' ');
// Public Overpass mirrors, tried in turn when one is busy (the main one is often at capacity).
const SERVERS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const dir = new URL('../.mosques/osm/', import.meta.url).pathname;
mkdirSync(dir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// A country by its border (area), or a rectangle (south,west,north,east), which is far lighter for the
// servers; the US is fetched in rectangles.
const query = (area) =>
  area.startsWith('bbox:')
    ? `[out:json][timeout:120][bbox:${area.slice(5)}];(node[amenity=place_of_worship][religion=muslim];way[amenity=place_of_worship][religion=muslim];relation[amenity=place_of_worship][religion=muslim];);out center tags;`
    : `[out:json][timeout:180];area[${area}]->.a;(node[amenity=place_of_worship][religion=muslim](area.a);way[amenity=place_of_worship][religion=muslim](area.a);relation[amenity=place_of_worship][religion=muslim](area.a););out center tags;`;

// The US in rectangles: the 48 states in 3° squares, then Alaska and Hawaii. Rectangles reach over the
// borders, so places in Canada (known from its own download), Mexico and the Bahamas are dropped after.
const US_BOXES = [];
for (let s = 24; s < 50; s += 3) for (let w = -125; w < -66; w += 3) US_BOXES.push([s, w, s + 3, w + 3]);
US_BOXES.push([51, -180, 72, -129], [18.5, -161, 22.5, -154]);
// The US-Mexico border, west to east, roughly (Pacific to the mouth of the Rio Grande).
const MEXICO_LINE = [[-117.13, 32.53], [-114.72, 32.72], [-111.07, 31.33], [-108.21, 31.33], [-108.21, 31.78], [-106.53, 31.78], [-104.9, 30.6], [-104.5, 29.6], [-103.2, 28.97], [-102.4, 29.77], [-101.4, 29.77], [-100.3, 28.3], [-99.5, 27.5], [-99.1, 26.4], [-97.15, 25.95]];
function inMexico(lat, lng) {
  for (let i = 1; i < MEXICO_LINE.length; i++) {
    const [x1, y1] = MEXICO_LINE[i - 1];
    const [x2, y2] = MEXICO_LINE[i];
    if (lng >= x1 && lng <= x2) return lat < (x2 === x1 ? Math.min(y1, y2) : y1 + ((y2 - y1) * (lng - x1)) / (x2 - x1));
  }
  return lng > -117.13 && lng < -97.15 && lat < 25.9;
}
const inBahamas = (lat, lng) => lat < 27.4 && lng > -79.9;

// A rectangle can truly hold no mosque (sea, desert), so an empty answer is accepted at once.
const fetchBox = (box, label) => fetchArea(box, label, true);

async function fetchArea(area, label, emptyIsFine = false) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const server = SERVERS[(attempt - 1) % SERVERS.length];
    try {
      const res = await fetch(server, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'RattilQuran/1.0 (dev@voultrex.com)' },
        body: new URLSearchParams({ data: query(area) }),
        signal: AbortSignal.timeout(200_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      // A busy server can answer 200 with a remark ("runtime error", "timed out") and no elements.
      if (json.remark) throw new Error(json.remark.slice(0, 80));
      // A server whose area index is missing or stale answers with nothing; ask the others first.
      if (!json.elements.length && !emptyIsFine && attempt < 3) throw new Error('empty answer');
      return json.elements;
    } catch (e) {
      process.stdout.write(`   ${label}: ${e.message}, trying again (${attempt}/6)\n`);
      await sleep(15_000 * attempt);
    }
  }
  throw new Error(`${label}: gave up`);
}

const countries = process.argv.slice(2).length ? process.argv.slice(2) : MINORITY;
let total = 0;
const skipped = [];
// A country the servers won't answer for is skipped and tried once more at the end.
const queue = [...countries];
for (let i = 0; i < queue.length; i++) {
  const cc = queue[i];
  try {
    total += await downloadCountry(cc, `[${i + 1}/${queue.length}] ${cc}`);
  } catch (e) {
    if (i < countries.length) {
      console.log(`   ${cc}: the servers are too busy, moving on and coming back to it at the end`);
      queue.push(cc);
    } else {
      console.log(`   ${cc}: still not answering, skipped (run this script again later)`);
      skipped.push(cc);
    }
  }
}
console.log(`\nDone: ${total.toLocaleString()} mosques, saved in .mosques/osm/${skipped.length ? `. Not yet: ${skipped.join(', ')}` : ''}`);
// Unfinished: a failing exit, so a retry loop (until node scripts/mosques-osm.mjs US; do …) tries again.
if (skipped.length) process.exitCode = 1;

async function downloadCountry(cc, tag) {
  const file = `${dir}${cc}.json`;
  if (existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).elements.length) {
    const n = JSON.parse(readFileSync(file, 'utf8')).elements.length;
    console.log(`${tag}  ${String(n).padStart(6)} mosques  (already downloaded)   total ${(total + n).toLocaleString()}`);
    return n;
  }
  let elements = [];
  if (cc === 'US') {
    // Kept as each rectangle comes (.mosques/osm/us-boxes/<n>.json), so a restart carries on from there.
    mkdirSync(`${dir}us-boxes/`, { recursive: true });
    for (const [j, [south, west, north, east]] of US_BOXES.entries()) {
      const boxFile = `${dir}us-boxes/${j}.json`;
      const kept = existsSync(boxFile);
      const got = kept ? JSON.parse(readFileSync(boxFile, 'utf8')) : await fetchBox(`bbox:${south},${west},${north},${east}`, `US box ${j + 1}`);
      if (!kept) writeFileSync(boxFile, JSON.stringify(got));
      elements.push(...got);
      process.stdout.write(`   US ${String(j + 1).padStart(3)}/${US_BOXES.length}  ${String(got.length).padStart(4)} here  (US so far ${elements.length.toLocaleString()})${kept ? '  (already downloaded)' : ''}\n`);
      if (!kept) await sleep(1500);
    }
    // Once each, and only in the US.
    const canada = new Set(existsSync(`${dir}CA.json`) ? JSON.parse(readFileSync(`${dir}CA.json`, 'utf8')).elements.map((e) => `${e.type}/${e.id}`) : []);
    const seen = new Map();
    for (const e of elements) {
      const key = `${e.type}/${e.id}`;
      const lat = e.lat ?? e.center?.lat;
      const lng = e.lon ?? e.center?.lon;
      if (lat === undefined || canada.has(key) || inMexico(lat, lng) || inBahamas(lat, lng)) continue;
      const country = e.tags?.['addr:country'];
      if (country && country !== 'US') continue;
      seen.set(key, e);
    }
    elements = [...seen.values()];
  } else {
    elements = await fetchArea(`"ISO3166-1"="${cc}"][admin_level=2`, cc);
  }
  writeFileSync(file, JSON.stringify({ country: cc, downloaded: new Date().toISOString(), elements }));
  console.log(`${tag}  ${String(elements.length).padStart(6)} mosques   total ${(total + elements.length).toLocaleString()}`);
  await sleep(5000);
  return elements.length;
}
