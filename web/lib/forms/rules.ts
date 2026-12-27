/**
 * What the three forms accept, shared by the pages (to show a mistake next to its field before
 * sending) and app/form-actions.ts (which checks everything again; the browser is never trusted).
 */
import { COUNTRY_CODES } from './countries';

export type Errors = Partial<Record<string, string>>;

/** What a form action answers: done, or what to fix (per field, or for the whole form). */
export type FormResult = { ok: true } | { ok: false; errors?: Errors; error?: string };

export const KINDS = [
  { value: 'mosque', label: 'Mosque' },
  { value: 'prayer_room', label: 'Prayer room' },
] as const;

export const TOPICS = [
  { value: 'mosque_wrong', label: 'A mosque: wrong name or place' },
  { value: 'mosque_closed', label: 'A mosque: closed' },
  { value: 'mosque_photo', label: 'A mosque: wrong photo' },
  { value: 'mosque_not_sunni', label: 'A mosque: not a Sunni mosque' },
  { value: 'mosque_duplicate', label: 'A mosque: listed twice' },
  { value: 'quran', label: 'Quran text or translation' },
  { value: 'prayer_times', label: 'Prayer times' },
  { value: 'app', label: 'The app' },
  { value: 'website', label: 'The website' },
  { value: 'other', label: 'Something else' },
] as const;
export type Topic = (typeof TOPICS)[number]['value'];
export const isTopic = (s: string): s is Topic => TOPICS.some((t) => t.value === s);
/** Reports about the Quran's text or its translation are read first. */
export const URGENT_TOPICS: readonly Topic[] = ['quran'];

export const SUBJECTS = [
  { value: 'general', label: 'General' },
  { value: 'api', label: 'API / developers' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'press', label: 'Press' },
  { value: 'other', label: 'Other' },
] as const;
export type Subject = (typeof SUBJECTS)[number]['value'];
export const isSubject = (s: string): s is Subject => SUBJECTS.some((t) => t.value === s);

export const LIMITS = {
  name: 120,
  personName: 100,
  address: 300,
  notes: 2000,
  message: 5000,
  credit: 100,
  email: 254,
  ref: 300,
} as const;
export const MIN_MESSAGE = 10;

export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export const PHOTO_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
export type PhotoType = keyof typeof PHOTO_TYPES;

/**
 * A plain check of an email's shape: something@something.tld. No spaces, control characters or the
 * characters that separate or quote addresses in a mail header (<>()[]\,;:"), since it becomes the
 * contact email's Reply-To.
 */
export const isEmail = (s: string) =>
  s.length <= LIMITS.email && /^[^\s\p{Cc}@<>()[\]\\,;:"]+@[^\s\p{Cc}@<>()[\]\\,;:"]+\.[^\s\p{Cc}@<>()[\]\\,;:".]{2,}$/u.test(s);

/** A site path to report: starts with one slash, short, no protocol. */
export const isPagePath = (s: string) => s.length <= LIMITS.ref && /^\/(?!\/)[^\s]*$/.test(s);

/** A mosque id as stored in mosques.place_id (Google ids, 'osm:node/123', 'overture:…', 'wikidata:Q…'). */
export const isMosqueId = (s: string) => s.length <= 200 && /^[\w:./-]+$/.test(s);

export const isLat = (n: number) => Number.isFinite(n) && n >= -90 && n <= 90;
export const isLng = (n: number) => Number.isFinite(n) && n >= -180 && n <= 180;

/** Control characters other than tab and line breaks (C0, DEL, C1): never kept from a form. */
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g;

/**
 * Collapse runs of spaces in one-line fields (so no line break, and no header injection, survives in
 * a name or subject); keep line breaks in long ones.
 */
export const oneLine = (s: string) => s.replace(CONTROL, '').replace(/\s+/g, ' ').trim();
export const multiLine = (s: string) =>
  s.replace(CONTROL, '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{4,}/g, '\n\n\n').trim();

const tooLong = (label: string, max: number) => `${label} can be up to ${max.toLocaleString('en')} characters.`;

export type MosqueInput = {
  name: string;
  kind: string;
  lat: number;
  lng: number;
  address: string;
  country: string;
  notes: string;
  email: string;
  hasPhoto: boolean;
  photoCredit: string;
  photoLicence: boolean;
  sunni: boolean;
  publish: boolean;
};

export function checkMosque(v: MosqueInput): Errors {
  const e: Errors = {};
  if (v.name.length < 2) e.name = 'Give the mosque’s name.';
  else if (v.name.length > LIMITS.name) e.name = tooLong('The name', LIMITS.name);
  if (!KINDS.some((k) => k.value === v.kind)) e.kind = 'Choose mosque or prayer room.';
  if (!isLat(v.lat) || !isLng(v.lng) || (v.lat === 0 && v.lng === 0)) e.location = 'Put a pin on the map where the mosque is, or use your location.';
  if (v.address.length > LIMITS.address) e.address = tooLong('The address', LIMITS.address);
  if (!v.country) e.country = 'Choose the country.';
  else if (!COUNTRY_CODES.has(v.country)) e.country = 'Choose a country from the list.';
  if (v.notes.length > LIMITS.notes) e.notes = tooLong('Notes', LIMITS.notes);
  if (v.email && !isEmail(v.email)) e.email = 'This email doesn’t look complete.';
  if (v.hasPhoto) {
    if (v.photoCredit.length < 2) e.photoCredit = 'Say whose name to show with the photo.';
    else if (v.photoCredit.length > LIMITS.credit) e.photoCredit = tooLong('The name', LIMITS.credit);
    if (!v.photoLicence) e.photoLicence = 'Tick this to send the photo, or remove the photo.';
  }
  if (!v.sunni) e.sunni = 'We only list Sunni mosques and prayer rooms.';
  if (!v.publish) e.publish = 'We need your agreement to publish it.';
  return e;
}

export type ReportInput = { topic: string; message: string; email: string };

export function checkReport(v: ReportInput): Errors {
  const e: Errors = {};
  if (!isTopic(v.topic)) e.topic = 'Choose what it’s about.';
  if (v.message.length < MIN_MESSAGE) e.message = 'Tell us a little more, so we can find it.';
  else if (v.message.length > LIMITS.message) e.message = tooLong('The message', LIMITS.message);
  if (v.email && !isEmail(v.email)) e.email = 'This email doesn’t look complete.';
  return e;
}

export type ContactInput = { name: string; email: string; subject: string; message: string };

export function checkContact(v: ContactInput): Errors {
  const e: Errors = {};
  if (v.name.length < 1) e.name = 'Give your name.';
  else if (v.name.length > LIMITS.personName) e.name = tooLong('Your name', LIMITS.personName);
  if (!v.email) e.email = 'Give your email, so we can reply.';
  else if (!isEmail(v.email)) e.email = 'This email doesn’t look complete.';
  if (!isSubject(v.subject)) e.subject = 'Choose a subject.';
  if (v.message.length < MIN_MESSAGE) e.message = 'Write a few words more.';
  else if (v.message.length > LIMITS.message) e.message = tooLong('The message', LIMITS.message);
  return e;
}

/**
 * The fields of a submitted form, read the same way on both sides. Anything far past the longest
 * limit is cut first (it fails its length check either way), so a huge field costs nothing to tidy.
 */
const FIELD_MAX = 4 * LIMITS.message;
export const field = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === 'string' ? v.slice(0, FIELD_MAX) : '';
};
export const ticked = (f: FormData, k: string) => field(f, k) === '1';

export const readMosque = (f: FormData, hasPhoto: boolean): MosqueInput => ({
  name: oneLine(field(f, 'name')),
  kind: field(f, 'kind'),
  lat: field(f, 'lat') === '' ? NaN : Number(field(f, 'lat')),
  lng: field(f, 'lng') === '' ? NaN : Number(field(f, 'lng')),
  address: oneLine(field(f, 'address')),
  country: field(f, 'country').toUpperCase(),
  notes: multiLine(field(f, 'notes')),
  email: field(f, 'email').trim(),
  hasPhoto,
  photoCredit: oneLine(field(f, 'photoCredit')),
  photoLicence: ticked(f, 'photoLicence'),
  sunni: ticked(f, 'sunni'),
  publish: ticked(f, 'publish'),
});

export const readReport = (f: FormData): ReportInput => ({
  topic: field(f, 'topic'),
  message: multiLine(field(f, 'message')),
  email: field(f, 'email').trim(),
});

export const readContact = (f: FormData): ContactInput => ({
  name: oneLine(field(f, 'name')),
  email: field(f, 'email').trim(),
  subject: field(f, 'subject'),
  message: multiLine(field(f, 'message')),
});

/** The honeypot: a field people never see. Anything in it means a bot filled the form. */
export const HONEYPOT = 'website';
