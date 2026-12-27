// Shared by the mosque loaders (OpenStreetMap, Overture): the Sunni filter, the map square (geohash),
// SQL quoting, and the upload to the Cloudflare D1 database.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

/** Places that are not Sunni mosques, judged by name on whole words ("Rashida Masjid" isn't "Shia"). */
export const NAME_RULES = [
  ['ahmadiyya', /\bahmadi(yya|yyah|ya|yat|ia)?\b|\bqadian|\bbait-?ul-?futuh\b|أحمدية|احمدیہ|احمدی|قادیانی|قادياني/i],
  ['shia', new RegExp([
    /\bshi'?a\b|\bshia\b|\bimam\s?-?bar(gah|ga|gha|a|ah)\b|\bhus+[ae]i?ni(ya|yah|yya|a|at|ah)?\b|\bhus+[ae]in(ia|iya|iyah|iyya|iat)\b/.source,
    /\bzainabi(ya|yah|a)\b|\bzainab (center|centre)\b|\bja'?f+ar(i|ia|iya|iyah|iyya)\b|\bithna[ -]?ash(a|e)ri|\bkhoja\b|\bmomin\b|\bsbia\b/.source,
    // Names Shia centres take: Ahl al-Bayt, Imam Ali / Hussain / Mahdi …, Zahra, Fatimiyya, Ghadir, Najaf, Karbala.
    /\bahl[ -]?(ul|u|e|al)?[ -]?(e[ -])?(bayt|bait|beyt)\b|\bimam[ -](ali|hus+[ae]i?n|has+an|me?hdi|reza|rida|ja'?far|sadiq|baqir|kazim|zain)\b|\bmahdi(eh|ya|yya)?\b|\brou?zatul me?hdi\b/.source,
    // Buildings for the Muharram mourning (South Asia).
    /\bimam\s?-?ba(r|d)a\b|\bimambar|\bimambad|\bash(u|oo)r\s?-?khana|\baza\s?-?khana|\bmuharram committee\b/.source,
    /\b(al|az|el|dar)?[ -]?zahraa?\b|\bzehra\b|\bfat[ie]mi?y+(a|ah|eh)|\bghad[ei]e?r\b|\bnajaf\b|\bk[ae]rbala|\bdar[ -]e[ -]abbas\b|\bal[ -]?mustafa\b|\bhaid[ae]r(y|i)\b|\bhyderi\b|\bpanjtan\b/.source,
    /حسينية|حسینیه|حسينيه|امام\s?بارگاه|امامبارگاه|شيعة|شيعي|شیعه|جعفرية|جعفری|أهل البيت|اهل البيت|اهل‌بیت|مهدیه|الزهراء|زهرا/.source,
  ].join('|'), 'i')],
  ['ismaili', /\bismaili|\bjama'?a?t\s?-?khana|\bbohra\b|\bdawoodi\b|إسماعيلي|اسماعیلی/i],
  ['alevi', /\bcem ?evi\b|\balevi\b|\bbektaşi/i],
  ['nation_of_islam', /\bnation of islam\b|\bmuhammad'?s? (mosque|temple) (no\.?|number|#)\s?\d+|\btemple of islam\b|\belijah muhammad\b/i],
];
// Sunni mosques the rules above would catch.
const SUNNI = /\bimam ali k\.? muslim\b/i;

// Shrines (dargah, mazar, tomb) are visited, not prayed in; kept only when the name also says mosque.
const SHRINE = /darg(a|ah|ha)\b|\bmaza+r\b|\bmazaar|maqbara|ziyarat\b|shrine|\btomb\b|mausoleum|\brau?u?za\b|\brouza\b|\bastana\b|\btakiya\b|\bchilla\b|தர்கா|தர்ஹா|ദർഗ|درگاہ|درگاه|مزار|مقبرہ|ضريح/i;

// In countries where Shia, Ahmadi and Ismaili groups are absent or tiny, names like Zahra, Husaini, Mahdi,
// Ismailiah (after Sultan Ismail) or Ahmadi (a person) are ordinary Sunni mosque names; there only an
// explicit name leaves a place out.
const EXPLICIT = /\bshi'?a\b|\bshia\b|\bsyi'?ah\b|\bşi(i|a)\b|imam\s?-?bar|\bimambar|ash(u|oo)r\s?-?khana|ahmadiy+a+h?\b|qadian|\bbohra\b|dawoodi|jama'?a?t\s?-?khana|ithna[ -]?ash|أحمدية|شيعة|شيعي/i;

/** nameVerdict for those countries. */
export function lightVerdict(...names) {
  const why = nameVerdict(...names);
  return ['shia', 'ismaili', 'ahmadiyya'].includes(why) && !EXPLICIT.test(names.filter(Boolean).join(' | ')) ? null : why;
}

// Businesses, churches and the like that the map data files as mosques; kept only with a mosque word.
const NOT_A_MOSQUE = /church|chapel|cemetery|funeral|reiki|construction|consult|holding|\bexpress\b|business plaza|banquet|mentoring|(?<!of )\bmd\b|\bllc\b|quarters|istanbul|\bhwy\b|\blodge\b/i;
const MOSQUE_WORD = /masjid|prayer|masjed|mesjid|musjid|mosque|mousque|mosquee|moschee|moskee|moske|mezquita|moschea|meczet|džamija|islam|muslim|jami|cami|mescid|xhamia|dzamija|musall?a|surau|mus(h)?oll?a|quran|مسجد|جامع|مصلى/i;

/** Why a place's names show it isn't a Sunni mosque (or isn't a mosque at all), or null. */
export function nameVerdict(...names) {
  const text = names.filter(Boolean).join(' | ');
  if (!SUNNI.test(text)) for (const [reason, re] of NAME_RULES) if (re.test(text)) return reason;
  if (NOT_A_MOSQUE.test(text) && !MOSQUE_WORD.test(text)) return 'not_a_mosque';
  if (SHRINE.test(text) && !/masjid|masjed|musjid|maszid|mosque|mosquee|moschee|moskee|mezquita|cami|jami|jume?a|juma|palli|مسجد|جامع|மசூதி|பள்ளி/i.test(text)) return 'shrine';
  return null;
}

/** A prayer room in a mall, airport or campus rather than a mosque. */
export const PRAYER_ROOM = /prayer\s?(room|space|area|hall)|\bsurau\b|\bmus(h)?oll?a\b|\bmushalla\b|\blanggar\b|\bmescidi?\b|\bmusall?a[h]?\b|multi-?faith|quiet room|gebetsr(a|ä)um|salle de pri(e|è)re|lieu de pri(e|è)re|gebedsruimte|stilteruimte|sala (de oraci(o|ó)n|di preghiera|de ora(ç|c)(a|ã)o)|b(ö|o)nerum|bederom|bederum|مصلى|مصلّى/i;

// ---- Geohash (the map square, 6 characters, about 1.2 km by 0.6 km) ---------------------------------
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';
export function geohash(lat, lng, precision = 6) {
  let [latLo, latHi, lngLo, lngHi] = [-90, 90, -180, 180];
  let hash = '';
  let bits = 0;
  let ch = 0;
  let even = true;
  while (hash.length < precision) {
    if (even) {
      const mid = (lngLo + lngHi) / 2;
      if (lng >= mid) ((ch = (ch << 1) | 1), (lngLo = mid));
      else ((ch <<= 1), (lngHi = mid));
    } else {
      const mid = (latLo + latHi) / 2;
      if (lat >= mid) ((ch = (ch << 1) | 1), (latLo = mid));
      else ((ch <<= 1), (latHi = mid));
    }
    even = !even;
    if (++bits === 5) {
      hash += BASE32[ch];
      bits = 0;
      ch = 0;
    }
  }
  return hash;
}

export const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
export const mapsLink = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;

/**
 * How a loader writes a mosque that is already there: a fresh copy of the source's data, except that a row
 * staff edited in the admin panel (developers.ratilquran.com/admin) keeps their edit, and a hidden row
 * stays hidden (hidden_at and edited_at are never touched here). Replaces INSERT OR REPLACE, which
 * deleted the old row and lost both.
 */
export const KEEP_STAFF_CHANGES = `ON CONFLICT (place_id) DO UPDATE SET name = excluded.name, address = excluded.address, lat = excluded.lat,
  lng = excluded.lng, kind = excluded.kind, cell = excluded.cell, country = excluded.country,
  google_maps_url = excluded.google_maps_url, fetched_at = excluded.fetched_at, source = excluded.source
  WHERE mosques.edited_at IS NULL`;

/**
 * Uploads rows (already SQL value lists) and block-list entries (each starting with its quoted place_id) to D1 in pieces of 300, printing progress.
 * `removed` are place_ids to delete (duplicates). `label` names the files in .mosques/sql/.
 */
export function upload(label, rows, blocked, removed = []) {
  const sqlDir = new URL('../.mosques/sql/', import.meta.url).pathname;
  mkdirSync(sqlDir, { recursive: true });
  const pieces = [];
  for (let i = 0; i < rows.length; i += 300)
    pieces.push(`INSERT INTO mosques (place_id, name, address, lat, lng, kind, cell, country, google_maps_url, fetched_at, source) VALUES\n${rows.slice(i, i + 300).join(',\n')}\n${KEEP_STAFF_CHANGES};`);
  // Left-out places also leave the mosques table, so running a loader again with stricter rules cleans it.
  for (let i = 0; i < blocked.length; i += 300) {
    const part = blocked.slice(i, i + 300);
    const ids = part.map((row) => row.slice(1, row.indexOf("', ") + 1)).join(', ');
    pieces.push(`INSERT OR REPLACE INTO mosque_blocklist (place_id, name, reason, added_at) VALUES\n${part.join(',\n')};\nDELETE FROM mosques WHERE place_id IN (${ids});`);
  }
  // Duplicates of a mosque already listed (another record of the same place) leave the table too.
  // Rows staff hid or edited in the admin panel stay.
  for (let i = 0; i < removed.length; i += 300)
    pieces.push(`DELETE FROM mosques WHERE place_id IN (${removed.slice(i, i + 300).map(q).join(', ')}) AND hidden_at IS NULL AND edited_at IS NULL;`);
  for (const [i, sql] of pieces.entries()) {
    const file = `${sqlDir}${label}-${i + 1}.sql`;
    writeFileSync(file, sql);
    // A dropped connection fails one part; try it again a few times before giving up.
    for (let attempt = 1; ; attempt++) {
      try {
        execFileSync('npx', ['wrangler', 'd1', 'execute', 'rattil-mosques', '--remote', '--file', file, '--yes'], { stdio: 'pipe' });
        break;
      } catch (e) {
        if (attempt === 4) throw e;
        console.log(`   part ${i + 1} failed (${String(e.stderr ?? e.message).match(/ERROR\] (.*)/)?.[1] ?? 'error'}), trying again`);
        execFileSync('sleep', [String(10 * attempt)]);
      }
    }
    console.log(`   uploaded part ${i + 1}/${pieces.length}`);
  }
}

/** Runs a read query on the D1 database and returns its rows. */
export function d1Rows(sql) {
  const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'rattil-mosques', '--remote', '--json', '--command', sql], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 256 * 1024 * 1024 });
  return JSON.parse(out.toString())[0].results;
}

/** Metres between two points. */
export function metres(a, b) {
  const rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad);
  const y = (b.lat - a.lat) * rad;
  return Math.sqrt(x * x + y * y) * 6371000;
}

// Words every mosque name shares, which say nothing about which mosque it is.
const COMMON = new Set('masjid masjed musjid mosque mosquee moschee moskee moske moskeen mezquita moschea mesquita camii cami camisi jami jamia jame jama jamaa islamic islamique islamisches islamische islamitische islam muslim muslims musulmane musulman center centre centrum zentrum society association assoc community cultural culturel kultur kulturverein kulturzentrum verein foundation trust inc llc ltd of the and de la le les du des der die das el al an ar as at az ul un us e i a dar darul daar bait baitul house institute academy school vendredi friday jummah juma minaret ancienne old new nouvelle grande grand great central centrale merkez ulu gemeinde gemeinschaft gemeindezentrum ditib igmg atib vikz moskeeen'.split(' '));
/** The words that tell one mosque's name from another's. */
export function nameWords(name) {
  return new Set(
    (name ?? '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 2 && !COMMON.has(w)),
  );
}

/** The name in plain lower-case letters ("Mosquée Attâyab-ul-Massâdid" → "mosquee attayab ul massadid"). */
const plain = (name) =>
  (name ?? '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Two spellings of one word ("sultania" / "sulthainia", "kharza" / "khazra"): a letter or two apart. */
function sameWord(a, b) {
  if (a === b) return true;
  const allowed = Math.min(a.length, b.length) >= 7 ? 2 : Math.min(a.length, b.length) >= 5 ? 1 : 0;
  if (!allowed || Math.abs(a.length - b.length) > allowed) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length] <= allowed;
}

/**
 * The same mosque recorded twice. Neighbouring mosques are common (several associations on one block),
 * and names often share only the town, so within one source this is careful:
 *   - within 15 m whatever the names (the same building);
 *   - the same name (or one name inside the other), when the name says which mosque, within 400 m.
 * Across two sources (`across`), whose positions and spellings differ, it is looser, since a wrong match
 * only hides the second record:
 *   - within 50 m whatever the names, or 100 m when one has no name;
 *   - names whose telling words mostly agree (allowing a letter or two), within 400 m, or all of the
 *     shorter name's telling words in the other, within 150 m (not with `wordsOnly`, where that is
 *     often only the town: "Masjid Wanita Sungai Limau" and "Masjid Raya Sungai Limau").
 */
export function samePlace(a, b, across = false, wordsOnly = false) {
  const d = metres(a, b);
  if (d > 400) return false;
  if (d <= (across ? 50 : 15)) return true;
  const [wa, wb] = [a.words ?? nameWords(a.name), b.words ?? nameWords(b.name)];
  if (across && d <= 100 && (!a.name || !b.name)) return true;
  // A name only counts when it says which mosque ("Mosquée" or "Moschee Hagen" doesn't).
  if (!wa.size || !wb.size) return false;
  const [pa, pb] = [` ${plain(a.name)} `, ` ${plain(b.name)} `];
  if (pa === pb) return true;
  if ((wa.size > 1 && pb.includes(pa)) || (wb.size > 1 && pa.includes(pb))) return true;
  if (!across) return false;
  let both = 0;
  for (const w of wa) for (const v of wb) if (sameWord(w, v)) { both++; break; }
  return both / Math.max(wa.size, wb.size) > 0.5 || (!wordsOnly && d <= 150 && both === Math.min(wa.size, wb.size));
}

/** A lookup of places by 0.01° square (about 1 km) and its neighbours, for samePlace checks (`across` two sources). */
export function nearIndex(places, across = false, wordsOnly = false) {
  const grid = new Map();
  const key = (p) => `${Math.floor(p.lat * 100)}:${Math.floor(p.lng * 100)}`;
  const add = (p) => {
    p.words ??= nameWords(p.name);
    const k = key(p);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(p);
  };
  for (const p of places) add(p);
  return {
    add,
    find(p) {
      const la = Math.floor(p.lat * 100);
      const ln = Math.floor(p.lng * 100);
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) for (const o of grid.get(`${la + i}:${ln + j}`) ?? []) if (samePlace(p, o, across, wordsOnly)) return o;
      return null;
    },
  };
}
