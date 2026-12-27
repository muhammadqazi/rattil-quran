'use server';

import { bindings, type Bindings } from '@/lib/cf';
import { absolute } from '@/lib/site';
import {
  HONEYPOT,
  PHOTO_MAX_BYTES,
  URGENT_TOPICS,
  checkContact,
  checkMosque,
  checkReport,
  field,
  isLat,
  isLng,
  isMosqueId,
  isPagePath,
  readContact,
  readMosque,
  readReport,
  type FormResult,
  type Topic,
} from '@/lib/forms/rules';
import { emailMessage, guessCountry, nearbyMosques, photoKey, sniffPhoto, turnstilePassed, withinLimit, type NearbyMosque } from '@/lib/forms/server';

/**
 * The website's three forms: Add a mosque, Report a problem, Contact. Each stores one row with
 * status 'new' for the admin panel (d1/forms.sql). Checked in order: the honeypot, the per-address
 * limit, Turnstile (when its keys are set), then every field. No network address is kept.
 */

const UNAVAILABLE =
  process.env.NODE_ENV === 'development'
    ? 'Development only: the Cloudflare bindings aren’t available (next.config.ts starts them for next dev; run d1/forms.sql locally).'
    : 'This form isn’t working right now. Please try again later.';
const BUSY = 'You’ve sent a few already. Please wait a minute and try again.';
const CHECK = 'The check that you’re not a bot didn’t pass. Please try it again.';
const FAILED = 'It didn’t send. Please try again in a moment.';

/** Each form's name: its rate-limit counter and the Turnstile action its widget is rendered with. */
type FormName = 'mosque' | 'report' | 'contact';

type Gate = { env: Bindings; db: NonNullable<Bindings['MOSQUES_DB']> } | { result: FormResult };

async function gate(form: FormData, name: FormName): Promise<Gate> {
  // A bot filled the field people never see: answer as if it worked, keep nothing.
  if (field(form, HONEYPOT)) return { result: { ok: true } };
  const env = await bindings();
  if (!env?.MOSQUES_DB) return { result: { ok: false, error: UNAVAILABLE } };
  if (!(await withinLimit(env, name))) return { result: { ok: false, error: BUSY } };
  if (!(await turnstilePassed(env, field(form, 'cf-turnstile-response'), name))) return { result: { ok: false, error: CHECK } };
  return { env, db: env.MOSQUES_DB };
}

const orNull = (s: string) => (s ? s : null);

/** Add a mosque: the details, and a photo kept in the private bucket until it's reviewed. */
export async function submitMosque(_: FormResult | undefined, form: FormData): Promise<FormResult> {
  const g = await gate(form, 'mosque');
  if ('result' in g) return g.result;

  const file = form.get('photo');
  const photo = file instanceof File && file.size > 0 ? file : null;
  const v = readMosque(form, Boolean(photo));
  const errors = checkMosque(v);

  let bytes: Uint8Array | null = null;
  let type = null as ReturnType<typeof sniffPhoto>;
  if (photo) {
    if (photo.size > PHOTO_MAX_BYTES) errors.photo = 'The photo can be up to 8 MB.';
    else {
      bytes = new Uint8Array(await photo.arrayBuffer());
      type = sniffPhoto(bytes);
      if (!type) errors.photo = 'Send the photo as a JPEG, PNG or WebP image.';
    }
  }
  if (Object.keys(errors).length) return { ok: false, errors };

  const id = crypto.randomUUID();
  try {
    let key: string | null = null;
    if (bytes && type) {
      if (!g.env.UPLOADS) return { ok: false, error: UNAVAILABLE };
      key = photoKey(id, type);
      // Stored under the type its bytes showed (never the browser's claim), and marked as a download,
      // so it can't be opened as a page even if the private bucket were ever served.
      await g.env.UPLOADS.put(key, bytes.buffer as ArrayBuffer, {
        httpMetadata: { contentType: type, contentDisposition: 'attachment' },
        customMetadata: { submission: id },
      });
    }
    await g.db
      .prepare(
        `INSERT INTO mosque_submissions (id, name, kind, lat, lng, address, country, notes, email, photo_key, photo_credit, sunni_confirmed, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'new', ?)`,
      )
      .bind(
        id,
        v.name,
        v.kind,
        Math.round(v.lat * 1e6) / 1e6,
        Math.round(v.lng * 1e6) / 1e6,
        orNull(v.address),
        v.country,
        orNull(v.notes),
        orNull(v.email),
        key,
        key ? v.photoCredit : null,
        Date.now(),
      )
      .run();
  } catch (e) {
    console.error('mosque submission not stored', (e as Error)?.message);
    return { ok: false, error: FAILED };
  }
  return { ok: true };
}

/** The mosques we already list near a pin ("Is it one of these?"), and a guess at its country. */
export async function findNearby(lat: number, lng: number): Promise<{ mosques: NearbyMosque[]; country: string | null } | null> {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !isLat(lat) || !isLng(lng)) return null;
  const env = await bindings();
  if (!env?.MOSQUES_DB) return null;
  try {
    const [mosques, country] = await Promise.all([nearbyMosques(env.MOSQUES_DB, lat, lng), guessCountry(env.MOSQUES_DB, lat, lng)]);
    return { mosques, country };
  } catch {
    return null;
  }
}

/** Report a problem, with the mosque or page it came from. */
export async function submitReport(_: FormResult | undefined, form: FormData): Promise<FormResult> {
  const g = await gate(form, 'report');
  if ('result' in g) return g.result;

  const v = readReport(form);
  const errors = checkReport(v);
  if (Object.keys(errors).length) return { ok: false, errors };

  const mosque = field(form, 'mosque');
  const page = field(form, 'page');
  const subjectRef = mosque && isMosqueId(mosque) ? mosque : page && isPagePath(page) ? page : null;
  const pageUrl = page && isPagePath(page) ? absolute(page) : null;
  try {
    await g.db
      .prepare(
        `INSERT INTO reports (id, topic, subject_ref, page_url, message, email, urgent, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?)`,
      )
      .bind(crypto.randomUUID(), v.topic, subjectRef, pageUrl, v.message, orNull(v.email), URGENT_TOPICS.includes(v.topic as Topic) ? 1 : 0, Date.now())
      .run();
  } catch (e) {
    console.error('report not stored', (e as Error)?.message);
    return { ok: false, error: FAILED };
  }
  return { ok: true };
}

/** Contact: stored, and emailed when the EMAIL binding and CONTACT_TO are set. */
export async function submitContact(_: FormResult | undefined, form: FormData): Promise<FormResult> {
  const g = await gate(form, 'contact');
  if ('result' in g) return g.result;

  const v = readContact(form);
  const errors = checkContact(v);
  if (Object.keys(errors).length) return { ok: false, errors };

  const id = crypto.randomUUID();
  try {
    await g.db
      .prepare(`INSERT INTO messages (id, name, email, subject, message, status, created_at) VALUES (?, ?, ?, ?, ?, 'new', ?)`)
      .bind(id, v.name, v.email, v.subject, v.message, Date.now())
      .run();
  } catch (e) {
    console.error('message not stored', (e as Error)?.message);
    return { ok: false, error: FAILED };
  }
  await emailMessage(g.env, { id, ...v });
  return { ok: true };
}
