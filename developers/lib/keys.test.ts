import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { KEY_PATTERN, PREFIX_LENGTH, cleanKeyName, generateKey, randomBase62, sha256Hex, standing, utcDayStart } from './keys.ts';

test('a key has the shape of the contract', async () => {
  for (let i = 0; i < 200; i++) {
    const k = await generateKey();
    assert.match(k.key, KEY_PATTERN);
    assert.equal(k.key.length, 9 + 32);
    assert.equal(k.prefix.length, PREFIX_LENGTH);
    assert.equal(k.prefix, k.key.slice(0, 13));
    assert.ok(k.prefix.startsWith('rtl_live_'));
    assert.match(k.hash, /^[0-9a-f]{64}$/);
    assert.match(k.id, /^key_[0-9a-f]{16}$/);
  }
});

test('the hash is the hex SHA-256 of the whole key', async () => {
  const k = await generateKey();
  assert.equal(k.hash, createHash('sha256').update(k.key).digest('hex'));
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

test('keys and ids do not repeat', async () => {
  const keys = new Set<string>();
  const ids = new Set<string>();
  for (let i = 0; i < 1000; i++) {
    const k = await generateKey();
    keys.add(k.key);
    ids.add(k.id);
  }
  assert.equal(keys.size, 1000);
  assert.equal(ids.size, 1000);
});

test('base62 uses every character about equally', () => {
  const s = randomBase62(62 * 2000);
  const counts = new Map<string, number>();
  for (const c of s) counts.set(c, (counts.get(c) ?? 0) + 1);
  assert.equal(counts.size, 62);
  for (const n of counts.values()) assert.ok(n > 1600 && n < 2400, `count ${n}`);
});

test('key names are cleaned', () => {
  assert.equal(cleanKeyName('  My   app  '), 'My app');
  assert.equal(cleanKeyName(''), null);
  assert.equal(cleanKeyName('   '), null);
  assert.equal(cleanKeyName(42), null);
  assert.equal(cleanKeyName('x'.repeat(100))?.length, 60);
});

test('banned beats suspended; a suspension counts until its time has passed', () => {
  const now = Date.UTC(2026, 9, 20, 12);
  assert.equal(standing({ banned: false, suspendedUntil: null, suspendReason: null }, now), null);
  assert.equal(standing({ banned: false, suspendedUntil: now - 1, suspendReason: 'x' }, now), null);
  assert.deepEqual(standing({ banned: false, suspendedUntil: now + 1, suspendReason: 'x' }, now), { kind: 'suspended', until: now + 1, reason: 'x' });
  assert.deepEqual(standing({ banned: true, suspendedUntil: now + 1, suspendReason: null }, now), { kind: 'banned', reason: null });
  assert.equal(utcDayStart(now), Date.UTC(2026, 9, 20));
  assert.equal(utcDayStart(Date.UTC(2026, 9, 20)), Date.UTC(2026, 9, 20));
});
