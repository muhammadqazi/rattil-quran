import 'server-only';

import { headers } from 'next/headers';

import { secret, type Bindings, type D1 } from '@/lib/cf';

import { cellsAround, geohash, metres } from './geo';
import { PHOTO_TYPES, SUBJECTS, type PhotoType } from './rules';

/** Contact messages are sent from this address (Cloudflare Email Sending on ratilquran.com). */
export const CONTACT_FROM = 'noreply@ratilquran.com';

/**
 * Five sends a minute per network address (the FORM_LIMIT binding). The address is only the
 * counter's key: it isn't stored or logged. Without the binding (a bare Node server) nothing is limited.
 */
export async function withinLimit(env: Bindings, form: string): Promise<boolean> {
  if (!env.FORM_LIMIT) return true;
  const ip = (await headers()).get('cf-connecting-ip') ?? 'local';
  try {
    const { success } = await env.FORM_LIMIT.limit({ key: `${form}:${ip}` });
    return success;
  } catch {
    // A limiter that can't answer shouldn't stop a person from sending.
    return true;
  }
}

/** Turnstile is checked only when both keys are set (the site key is public, the secret is not). */
export function turnstileOn(env: Bindings | null): boolean {
  return Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && secret(env, 'TURNSTILE_SECRET_KEY'));
}

/** Where the forms are: a token made on any other site is refused. */
const TURNSTILE_HOSTS = new Set(['ratilquran.com', 'www.ratilquran.com']);

/**
 * Asks Cloudflare whether the token is real and unused, then checks it was made on this site
 * (`hostname`) for this form (`action`, set by components/forms/turnstile.tsx), so a token from
 * another form or another site that uses the same key can't be spent here. In development the
 * hostname is localhost, so only the action is checked there.
 */
export async function turnstilePassed(env: Bindings, token: string, action: string): Promise<boolean> {
  if (!turnstileOn(env)) return true;
  if (!token || token.length > 2048) return false;
  try {
    const body = new FormData();
    body.set('secret', secret(env, 'TURNSTILE_SECRET_KEY'));
    body.set('response', token);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = (await res.json()) as { success?: boolean; hostname?: string; action?: string };
    if (data.success !== true) return false;
    if (process.env.NODE_ENV !== 'development' && !TURNSTILE_HOSTS.has(data.hostname ?? '')) return false;
    return data.action === action;
  } catch {
    return false;
  }
}

/** The photo's real type from its first bytes (not the name or the type the browser claims). */
export function sniffPhoto(bytes: Uint8Array): PhotoType | null {
  const at = (i: number, ...b: number[]) => b.every((v, j) => bytes[i + j] === v);
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  return null;
}

export const photoKey = (id: string, type: PhotoType) => `submissions/${id}/${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}.${PHOTO_TYPES[type]}`;

export type NearbyMosque = { id: string; name: string; kind: string; metres: number; address: string | null };

/** "no such table": a fresh local database that has only the forms' tables. */
const missingTable = (e: unknown) => /no such table/i.test(String((e as Error)?.message ?? e));

/** Mosques we already list within `radius` metres of a point, nearest first, leaving out blocked and hidden ones. */
export async function nearbyMosques(db: D1, lat: number, lng: number, radius = 150): Promise<NearbyMosque[]> {
  const cells = cellsAround(lat, lng, radius);
  try {
    const { results } = await db
      .prepare(
        `SELECT m.place_id AS id, m.name, m.kind, m.address, m.lat, m.lng FROM mosques m
         LEFT JOIN mosque_blocklist b ON b.place_id = m.place_id
         WHERE m.cell IN (${cells.map(() => '?').join(', ')}) AND b.place_id IS NULL AND m.hidden_at IS NULL`,
      )
      .bind(...cells)
      .all<{ id: string; name: string; kind: string; address: string | null; lat: number; lng: number }>();
    return results
      .map((m) => ({ id: m.id, name: m.name, kind: m.kind, address: m.address, metres: Math.round(metres(lat, lng, m.lat, m.lng)) }))
      .filter((m) => m.metres <= radius)
      .sort((a, b) => a.metres - b.metres)
      .slice(0, 8);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/**
 * The country of the nearest mosque we list in the same 4-character cell (about 39 km by 20 km),
 * through the cell index as a prefix range (cells are 6 characters; 'z' is the last letter). Only a
 * suggestion for the menu: near a border it can be the neighbour, and the sender can change it.
 */
export async function guessCountry(db: D1, lat: number, lng: number): Promise<string | null> {
  const prefix = geohash(lat, lng, 4);
  const k = Math.cos((lat * Math.PI) / 180) ** 2;
  try {
    const row = await db
      .prepare(
        `SELECT country FROM mosques WHERE cell BETWEEN ? AND ? AND country IS NOT NULL
         ORDER BY (lat - ?) * (lat - ?) + (lng - ?) * (lng - ?) * ? LIMIT 1`,
      )
      .bind(prefix, `${prefix}zz`, lat, lat, lng, lng, k)
      .first<{ country: string }>();
    return row?.country ?? null;
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

/**
 * Emails a contact message to CONTACT_TO, plain text, with Reply-To set to the sender so a reply
 * reaches them. Skipped when the EMAIL binding or CONTACT_TO is missing; the message is already
 * stored, so a failed send is only noted (without the sender's details).
 */
export async function emailMessage(env: Bindings, m: { id: string; name: string; email: string; subject: string; message: string }) {
  const to = secret(env, 'CONTACT_TO');
  if (!env.EMAIL || !to) return;
  const subject = SUBJECTS.find((s) => s.value === m.subject)?.label ?? 'Other';
  // The name and email were checked (one line, no control characters, a plain address); the name
  // also loses the characters that quote or bracket an address, as it is the Reply-To's display name.
  const name = m.name.replace(/[<>"\\]/g, '').trim() || 'Someone';
  const text = [
    `From: ${name} <${m.email}>`,
    `Subject: ${subject}`,
    '',
    m.message,
    '',
    '—',
    `Sent from ratilquran.com/contact. Reply to this email to answer ${name}.`,
    `Message ${m.id}`,
  ].join('\n');
  try {
    await env.EMAIL.send({
      to,
      from: { email: CONTACT_FROM, name: 'Rattil Quran' },
      replyTo: { email: m.email, name },
      subject: `[${subject}] ${name}`.slice(0, 200),
      text,
    });
  } catch (e) {
    console.error('contact email not sent', (e as { code?: string })?.code ?? 'error', m.id);
  }
}

/** A listed mosque's name, for "About the mosque" on Report a problem (null when not found). */
export async function mosqueName(db: D1, id: string): Promise<string | null> {
  try {
    const row = await db.prepare('SELECT name FROM mosques WHERE place_id = ?').bind(id).first<{ name: string }>();
    return row?.name ?? null;
  } catch {
    return null;
  }
}
