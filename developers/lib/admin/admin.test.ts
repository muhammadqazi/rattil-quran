import assert from 'node:assert/strict';
import { test } from 'node:test';

import { geohash } from './geo.ts';
import { photoInfo, photoProblem } from './images.ts';
import { cleanCountry, cleanEmail, cleanId, cleanLat, cleanPlaceId, cleanText, mosqueEdit } from './input.ts';
import { nameVerdict } from './names.ts';
import { can, isStaffRole, type Permission } from './roles.ts';

test('a manager can check and accept, but not change mosques, accounts or the team', () => {
  const yes: Permission[] = ['overview', 'messages', 'reports', 'requests.decide', 'mosques.view', 'mosques.propose'];
  const no: Permission[] = ['requests.override', 'mosques.change', 'changes.decide', 'developers', 'team', 'activity'];
  for (const p of yes) assert.equal(can('manager', p), true, p);
  for (const p of no) assert.equal(can('manager', p), false, p);
  for (const p of [...yes, ...no]) assert.equal(can('super_admin', p), true, p);
});

test('only the two staff roles open the panel', () => {
  assert.equal(isStaffRole('manager'), true);
  assert.equal(isStaffRole('super_admin'), true);
  for (const r of ['developer', 'admin', 'SUPER_ADMIN', '', null, undefined, 1]) assert.equal(isStaffRole(r), false, String(r));
});

test('mosque ids: the API’s shapes only', () => {
  for (const id of ['osm:node/1', 'osm:way/22', 'osm:relation/3', 'wikidata:Q42', 'qa-awqaf:7', 'overture:00000000-0000-4000-8000-000000000002', 'community:0b9f3c1e-8a7d-4c2b-9e1f-123456789abc'])
    assert.equal(cleanPlaceId(id), id);
  for (const id of ['osm:node/1 OR 1=1', "osm:way/1'", 'ChIJabc', 'community:x', '', 'osm:node/']) assert.equal(cleanPlaceId(id), null, id);
});

test('row ids', () => {
  assert.ok(cleanId('0b9f3c1e-8a7d-4c2b-9e1f-123456789abc'));
  assert.ok(cleanId('chg_0123456789abcdef01234567'));
  assert.ok(cleanId('inv_0123456789abcdef'));
  for (const id of ['chg_xyz', 'inv_', '../etc', 'x'.repeat(36), null]) assert.equal(cleanId(id), null, String(id));
});

test('text, numbers, countries and emails are checked', () => {
  assert.equal(cleanText('  Masjid \n e  Sultan\u0000 ', 120), 'Masjid e Sultan');
  assert.equal(cleanText('x'.repeat(121), 120), null);
  assert.equal(cleanText('   ', 10), null);
  assert.equal(cleanLat('33.977'), 33.977);
  assert.equal(cleanLat('91'), null);
  assert.equal(cleanLat('1e3'), null);
  assert.equal(cleanLat('NaN'), null);
  assert.equal(cleanCountry('pk'), 'PK');
  assert.equal(cleanCountry(''), '');
  assert.equal(cleanCountry('PAK'), null);
  assert.equal(cleanEmail(' Someone@Example.COM '), 'someone@example.com');
  assert.equal(cleanEmail('no at sign'), null);
});

test('the edit form', () => {
  const f = new FormData();
  for (const [k, v] of Object.entries({ name: 'Masjid e Sultan', address: '', kind: 'mosque', lat: '33.977', lng: '72.907', country: 'pk' })) f.set(k, v);
  const ok = mosqueEdit(f);
  assert.deepEqual(ok, { ok: true, value: { name: 'Masjid e Sultan', address: '', kind: 'mosque', lat: 33.977, lng: 72.907, country: 'PK' } });
  f.set('kind', 'church');
  assert.equal(mosqueEdit(f).ok, false);
  f.set('kind', 'prayer_room');
  f.set('lng', '200');
  assert.equal(mosqueEdit(f).ok, false);
});

test('the Sunni name check matches the loaders', () => {
  assert.equal(nameVerdict('Masjid e Sultan'), null);
  assert.equal(nameVerdict('Jamia Masjid Faizan-e-Madina'), null);
  assert.equal(nameVerdict('Imambargah Hussainia'), 'shia');
  assert.equal(nameVerdict('Baitulfutuh Mosque'), 'ahmadiyya');
  assert.equal(nameVerdict('Ahmadiyya Muslim Mosque'), 'ahmadiyya');
  assert.equal(nameVerdict('Ismaili Jamatkhana'), 'ismaili');
  assert.equal(nameVerdict('Data Darbar shrine'), 'shrine');
  assert.equal(nameVerdict('Grace Church'), 'not_a_mosque');
  assert.equal(nameVerdict('Imam Ali K. Muslim Mosque'), null);
  // The sender's notes count too.
  assert.equal(nameVerdict('Central Mosque', 'run by the Ahmadiyya community'), 'ahmadiyya');
});

/** A WebP (VP8X) header of the given size, as canvas.toBlob writes it. */
function webp(width: number, height: number): Uint8Array {
  const b = new Uint8Array(40);
  b.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0);
  b.set([...'WEBP'].map((c) => c.charCodeAt(0)), 8);
  b.set([...'VP8X'].map((c) => c.charCodeAt(0)), 12);
  const w = width - 1;
  const h = height - 1;
  b.set([w & 255, (w >> 8) & 255, (w >> 16) & 255, h & 255, (h >> 8) & 255, (h >> 16) & 255], 24);
  return b;
}

/** A JPEG with one APP0 segment and a SOF0 frame header. */
function jpeg(width: number, height: number): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 3, 0, 0, 0, 0]);
}

test('photos: the real type and size are read from the bytes', () => {
  assert.deepEqual(photoInfo(webp(1000, 750)), { type: 'image/webp', ext: 'webp', width: 1000, height: 750 });
  assert.deepEqual(photoInfo(jpeg(800, 600)), { type: 'image/jpeg', ext: 'jpg', width: 800, height: 600 });
  assert.equal(photoProblem(webp(1000, 750)), null);
  assert.ok(photoProblem(webp(1600, 1200)));
  assert.ok(photoProblem(new TextEncoder().encode('<html><script>alert(1)</script></html>')));
  assert.ok(photoProblem(new Uint8Array(800 * 1024)));
  // A PNG (what Safari gives when asked for WebP) isn't taken.
  assert.equal(photoInfo(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(40).fill(0)])), null);
});

test('community mosques go in the same map square as the loaders put them', () => {
  assert.equal(geohash(33.977, 72.907).length, 6);
  assert.equal(geohash(51.5072, -0.1276), 'gcpvj0');
});

test('the invitation email: escaped, with the link, in HTML and plain text', async () => {
  const { inviteEmail } = await import('./email.ts');
  const link = 'https://developers.ratilquran.com/admin/join?token=' + 'a'.repeat(64);
  const m = inviteEmail({ to: 'new@example.com', role: 'Manager', fromName: '<script>x</script>', fromEmail: 'boss@example.com', link });
  assert.ok(!m.html.includes('<script>'));
  assert.ok(m.html.includes('&lt;script&gt;'));
  assert.ok(m.html.includes(`href="${link}"`));
  assert.ok(m.text.includes(link));
  assert.ok(m.text.includes('new@example.com'));
  assert.match(m.subject, /invited/);
});
