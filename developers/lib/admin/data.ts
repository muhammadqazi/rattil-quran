import 'server-only';

import { cellsAround, metres } from './geo';
import { cleanPlaceId } from './input';
import { nameVerdict } from './names';
import { adminEnv } from './staff';

/**
 * What the admin pages read. Mosques, mosque requests, reports and messages are in D1 rattil-mosques
 * (binding MOSQUES_DB, tables from web/d1/); accounts, staff and the activity log in rattil-developers (DB).
 */
export const PAGE_SIZE = 50;
export const SOURCES = ['osm', 'overture', 'wikidata', 'qa-awqaf', 'community'] as const;
export const SOURCE_LABEL: Record<string, string> = {
  osm: 'OpenStreetMap',
  overture: 'Overture Maps',
  wikidata: 'Wikidata',
  'qa-awqaf': 'Qatar Awqaf',
  community: 'Sent in by users',
};

const page = (n: unknown) => Math.max(1, Math.min(10_000, Number.parseInt(String(n ?? '1'), 10) || 1));
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

// ---- Counts for the overview and the sidebar ---------------------------------------------------------

export type Counts = { requests: number; escalated: number; reports: number; urgent: number; messages: number; changes: number };

export async function counts(): Promise<Counts> {
  const env = await adminEnv();
  const [a, b] = await Promise.all([
    env.MOSQUES_DB.prepare(
      `SELECT
         (SELECT COUNT(*) FROM mosque_submissions WHERE status = 'new') AS requests,
         (SELECT COUNT(*) FROM mosque_submissions WHERE status = 'escalated') AS escalated,
         (SELECT COUNT(*) FROM reports WHERE status = 'new') AS reports,
         (SELECT COUNT(*) FROM reports WHERE status = 'new' AND urgent = 1) AS urgent,
         (SELECT COUNT(*) FROM messages WHERE status = 'new') AS messages`,
    ).first<Omit<Counts, 'changes'>>(),
    env.DB.prepare(`SELECT COUNT(*) AS changes FROM mosque_change_request WHERE status = 'pending'`).first<{ changes: number }>(),
  ]);
  return { requests: 0, escalated: 0, reports: 0, urgent: 0, messages: 0, ...a, changes: b?.changes ?? 0 };
}

// ---- Mosques -------------------------------------------------------------------------------------------

export type MosqueRow = {
  place_id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  kind: string;
  country: string | null;
  source: string;
  hidden_at: number | null;
  hidden_reason: string | null;
  hidden_by: string | null;
  edited_at: number | null;
  edited_by: string | null;
  photo_url: string | null;
  blocked: string | null;
};

export type MosqueFilters = { q: string; country: string; source: string; kind: string; status: string; photo: string; page: number };

export function mosqueFilters(sp: Record<string, string | string[] | undefined>): MosqueFilters {
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string).trim() : '');
  const country = one('country').toUpperCase();
  return {
    q: one('q').slice(0, 100),
    country: /^[A-Z]{2}$/.test(country) || country === 'NONE' ? country : '',
    source: (SOURCES as readonly string[]).includes(one('source')) ? one('source') : '',
    kind: ['mosque', 'prayer_room'].includes(one('kind')) ? one('kind') : '',
    status: ['shown', 'hidden', 'edited', 'blocked'].includes(one('status')) ? one('status') : '',
    photo: ['yes', 'no'].includes(one('photo')) ? one('photo') : '',
    page: page(sp.page),
  };
}

const MOSQUE_COLUMNS = `m.place_id, m.name, m.address, m.lat, m.lng, m.kind, m.country, m.source, m.hidden_at, m.hidden_reason,
  m.hidden_by, m.edited_at, m.edited_by,
  (SELECT p.url FROM mosque_photos p WHERE p.place_id = m.place_id AND p.position = 1 AND p.url IS NOT NULL AND p.source IS NOT 'google') AS photo_url,
  (SELECT b.reason FROM mosque_blocklist b WHERE b.place_id = m.place_id) AS blocked`;

export async function listMosques(f: MosqueFilters): Promise<{ rows: MosqueRow[]; total: number; pages: number }> {
  const env = await adminEnv();
  const where: string[] = [];
  const args: unknown[] = [];
  const id = cleanPlaceId(f.q);
  if (id) {
    where.push('m.place_id = ?');
    args.push(id);
  }
  else if (f.q.length >= 2) {
    where.push(`(m.name LIKE ? ESCAPE '\\' OR m.address LIKE ? ESCAPE '\\')`);
    args.push(like(f.q), like(f.q));
  }
  if (f.country === 'NONE') where.push('m.country IS NULL');
  else if (f.country) {
    where.push('m.country = ?');
    args.push(f.country);
  }
  if (f.source) {
    where.push('m.source = ?');
    args.push(f.source);
  }
  if (f.kind) {
    where.push('m.kind = ?');
    args.push(f.kind);
  }
  if (f.status === 'shown') where.push('m.hidden_at IS NULL AND NOT EXISTS (SELECT 1 FROM mosque_blocklist b WHERE b.place_id = m.place_id)');
  if (f.status === 'hidden') where.push('m.hidden_at IS NOT NULL');
  if (f.status === 'edited') where.push('m.edited_at IS NOT NULL');
  if (f.status === 'blocked') where.push('EXISTS (SELECT 1 FROM mosque_blocklist b WHERE b.place_id = m.place_id)');
  if (f.photo) where.push(`${f.photo === 'no' ? 'NOT ' : ''}EXISTS (SELECT 1 FROM mosque_photos p WHERE p.place_id = m.place_id AND p.source IS NOT 'google')`);
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [list, total] = await env.MOSQUES_DB.batch([
    env.MOSQUES_DB.prepare(`SELECT ${MOSQUE_COLUMNS} FROM mosques m ${w} ORDER BY m.name COLLATE NOCASE, m.place_id LIMIT ? OFFSET ?`).bind(
      ...args,
      PAGE_SIZE,
      (f.page - 1) * PAGE_SIZE,
    ),
    env.MOSQUES_DB.prepare(`SELECT COUNT(*) AS n FROM mosques m ${w}`).bind(...args),
  ]);
  const n = (total.results[0] as { n: number } | undefined)?.n ?? 0;
  return { rows: list.results as MosqueRow[], total: n, pages: Math.max(1, Math.ceil(n / PAGE_SIZE)) };
}

export async function countries(): Promise<{ country: string; n: number }[]> {
  const env = await adminEnv();
  const { results } = await env.MOSQUES_DB.prepare('SELECT country, COUNT(*) AS n FROM mosques WHERE country IS NOT NULL GROUP BY country ORDER BY country').all<{
    country: string;
    n: number;
  }>();
  return results;
}

export async function getMosque(placeId: string): Promise<MosqueRow | null> {
  const env = await adminEnv();
  return env.MOSQUES_DB.prepare(`SELECT ${MOSQUE_COLUMNS} FROM mosques m WHERE m.place_id = ?`).bind(placeId).first<MosqueRow>();
}

export type Nearby = { place_id: string; name: string; metres: number; hidden: boolean; source: string };

/** Mosques we have within `radius` metres (hidden ones too, marked), nearest first. */
export async function nearbyMosques(lat: number, lng: number, radius = 150, except?: string): Promise<Nearby[]> {
  const env = await adminEnv();
  const cells = cellsAround(lat, lng, radius);
  const { results } = await env.MOSQUES_DB.prepare(
    `SELECT place_id, name, lat, lng, source, hidden_at FROM mosques WHERE cell IN (${cells.map(() => '?').join(', ')})`,
  )
    .bind(...cells)
    .all<{ place_id: string; name: string; lat: number; lng: number; source: string; hidden_at: number | null }>();
  return results
    .filter((m) => m.place_id !== except)
    .map((m) => ({ place_id: m.place_id, name: m.name, source: m.source, hidden: m.hidden_at !== null, metres: Math.round(metres(lat, lng, m.lat, m.lng)) }))
    .filter((m) => m.metres <= radius)
    .sort((a, b) => a.metres - b.metres)
    .slice(0, 8);
}

// ---- Mosque requests (the website's Add a mosque form) -----------------------------------------------

export type Submission = {
  id: string;
  name: string;
  kind: string;
  lat: number;
  lng: number;
  address: string | null;
  country: string | null;
  notes: string | null;
  email: string | null;
  photo_key: string | null;
  photo_credit: string | null;
  sunni_confirmed: number;
  status: string;
  created_at: number;
  reviewed_at: number | null;
  review_note: string | null;
  mosque_place_id: string | null;
};

export const REQUEST_STATUSES = ['new', 'escalated', 'approved', 'rejected', 'duplicate'] as const;

export async function listSubmissions(status: string, pageNo: number): Promise<{ rows: (Submission & { verdict: string | null; nearby: Nearby[] })[]; total: number }> {
  const env = await adminEnv();
  const st = (REQUEST_STATUSES as readonly string[]).includes(status) ? status : 'new';
  const [list, total] = await env.MOSQUES_DB.batch([
    env.MOSQUES_DB.prepare(`SELECT * FROM mosque_submissions WHERE status = ? ORDER BY created_at ${st === 'new' || st === 'escalated' ? 'ASC' : 'DESC'} LIMIT ? OFFSET ?`).bind(
      st,
      20,
      (pageNo - 1) * 20,
    ),
    env.MOSQUES_DB.prepare('SELECT COUNT(*) AS n FROM mosque_submissions WHERE status = ?').bind(st),
  ]);
  const rows = list.results as Submission[];
  const withChecks = await Promise.all(
    rows.map(async (s) => ({ ...s, verdict: nameVerdict(s.name, s.notes), nearby: s.status === 'approved' ? [] : await nearbyMosques(s.lat, s.lng) })),
  );
  return { rows: withChecks, total: (total.results[0] as { n: number }).n };
}

export async function getSubmission(id: string): Promise<Submission | null> {
  const env = await adminEnv();
  return env.MOSQUES_DB.prepare('SELECT * FROM mosque_submissions WHERE id = ?').bind(id).first<Submission>();
}

// ---- Reports and messages ------------------------------------------------------------------------------

export type Report = {
  id: string;
  topic: string;
  subject_ref: string | null;
  page_url: string | null;
  message: string;
  email: string | null;
  urgent: number;
  status: string;
  created_at: number;
  reviewed_at: number | null;
  review_note: string | null;
};

export type Message = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  created_at: number;
  reviewed_at: number | null;
  review_note: string | null;
};

export async function listReports(status: string, pageNo: number): Promise<{ rows: Report[]; total: number }> {
  const env = await adminEnv();
  const st = status === 'done' ? 'done' : 'new';
  const [list, total] = await env.MOSQUES_DB.batch([
    env.MOSQUES_DB.prepare(`SELECT * FROM reports WHERE status = ? ORDER BY urgent DESC, created_at ${st === 'new' ? 'ASC' : 'DESC'} LIMIT ? OFFSET ?`).bind(st, PAGE_SIZE, (pageNo - 1) * PAGE_SIZE),
    env.MOSQUES_DB.prepare('SELECT COUNT(*) AS n FROM reports WHERE status = ?').bind(st),
  ]);
  return { rows: list.results as Report[], total: (total.results[0] as { n: number }).n };
}

export async function listMessages(status: string, pageNo: number): Promise<{ rows: Message[]; total: number }> {
  const env = await adminEnv();
  const st = status === 'done' ? 'done' : 'new';
  const [list, total] = await env.MOSQUES_DB.batch([
    env.MOSQUES_DB.prepare(`SELECT * FROM messages WHERE status = ? ORDER BY created_at ${st === 'new' ? 'ASC' : 'DESC'} LIMIT ? OFFSET ?`).bind(st, PAGE_SIZE, (pageNo - 1) * PAGE_SIZE),
    env.MOSQUES_DB.prepare('SELECT COUNT(*) AS n FROM messages WHERE status = ?').bind(st),
  ]);
  return { rows: list.results as Message[], total: (total.results[0] as { n: number }).n };
}

// ---- Managers' asks ------------------------------------------------------------------------------------

export type ChangeRequest = {
  id: string;
  place_id: string;
  kind: 'hide' | 'show' | 'edit';
  changes: string | null;
  reason: string;
  requested_by: string;
  requester_email: string | null;
  created_at: number;
  status: string;
  decided_by_email: string | null;
  decided_at: number | null;
  note: string | null;
};

export async function listChanges(status: string, placeId?: string): Promise<ChangeRequest[]> {
  const env = await adminEnv();
  const st = ['pending', 'approved', 'rejected', 'withdrawn'].includes(status) ? status : 'pending';
  const { results } = await env.DB.prepare(
    `SELECT c.*, r.email AS requester_email, d.email AS decided_by_email FROM mosque_change_request c
     LEFT JOIN "user" r ON r.id = c.requested_by LEFT JOIN "user" d ON d.id = c.decided_by
     WHERE ${placeId ? 'c.place_id = ?' : 'c.status = ?'} ORDER BY c.created_at DESC LIMIT 100`,
  )
    .bind(placeId ?? st)
    .all<ChangeRequest>();
  return results;
}

// ---- Developers, staff and invitations -----------------------------------------------------------------

export type Developer = {
  id: string;
  name: string;
  email: string;
  role: string;
  banned: number;
  day_limit: number;
  suspended_until: number | null;
  suspend_reason: string | null;
  created_at: number;
  active_keys: number;
  all_keys: number;
  last_used: string | null;
  /** Suspended right now (suspended_until is in the future). */
  suspended: boolean;
};

export async function listDevelopers(q: string, filter: string, pageNo: number): Promise<{ rows: Developer[]; total: number }> {
  const env = await adminEnv();
  const where: string[] = [];
  const args: unknown[] = [];
  if (q.length >= 2) {
    where.push(`(u.email LIKE ? ESCAPE '\\' OR u.name LIKE ? ESCAPE '\\')`);
    args.push(like(q), like(q));
  }
  if (filter === 'banned') where.push('u.banned = 1');
  if (filter === 'suspended') {
    where.push('u.suspended_until > ?');
    args.push(Date.now());
  }
  if (filter === 'keys') where.push('EXISTS (SELECT 1 FROM api_key k WHERE k.user_id = u.id AND k.revoked_at IS NULL)');
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [list, total] = await env.DB.batch([
    env.DB.prepare(
      `SELECT u.id, u.name, u.email, u.role, u.banned, u.day_limit, u.suspended_until, u.suspend_reason, u.created_at,
         (SELECT COUNT(*) FROM api_key k WHERE k.user_id = u.id AND k.revoked_at IS NULL) AS active_keys,
         (SELECT COUNT(*) FROM api_key k WHERE k.user_id = u.id) AS all_keys,
         (SELECT MAX(k.last_used_on) FROM api_key k WHERE k.user_id = u.id) AS last_used
       FROM "user" u ${w} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
    ).bind(...args, PAGE_SIZE, (pageNo - 1) * PAGE_SIZE),
    env.DB.prepare(`SELECT COUNT(*) AS n FROM "user" u ${w}`).bind(...args),
  ]);
  const now = Date.now();
  const rows = (list.results as Omit<Developer, 'suspended'>[]).map((d) => ({ ...d, suspended: (d.suspended_until ?? 0) > now }));
  return { rows, total: (total.results[0] as { n: number }).n };
}

export type StaffMember = { id: string; name: string; email: string; role: string; banned: number; created_at: number; last_action: number | null };
export type Invite = {
  id: string;
  email: string;
  role: string;
  invited_by_email: string | null;
  created_at: number;
  expires_at: number;
  used_at: number | null;
  revoked_at: number | null;
  /** Can still be used. */
  open: boolean;
};

export async function listTeam(): Promise<{ staff: StaffMember[]; invites: Invite[] }> {
  const env = await adminEnv();
  const [staff, invites] = await env.DB.batch([
    env.DB.prepare(
      `SELECT u.id, u.name, u.email, u.role, u.banned, u.created_at,
         (SELECT MAX(a.created_at) FROM staff_activity a WHERE a.actor_id = u.id) AS last_action
       FROM "user" u WHERE u.role IN ('super_admin', 'manager') ORDER BY u.role DESC, u.email`,
    ),
    env.DB.prepare(
      `SELECT i.id, i.email, i.role, u.email AS invited_by_email, i.created_at, i.expires_at, i.used_at, i.revoked_at
       FROM staff_invite i LEFT JOIN "user" u ON u.id = i.invited_by ORDER BY i.created_at DESC LIMIT 30`,
    ),
  ]);
  const now = Date.now();
  return {
    staff: staff.results as StaffMember[],
    invites: (invites.results as Omit<Invite, 'open'>[]).map((i) => ({ ...i, open: !i.used_at && !i.revoked_at && i.expires_at > now })),
  };
}

// ---- Activity ------------------------------------------------------------------------------------------

export type Activity = { id: string; actor_email: string; actor_role: string; action: string; target: string | null; detail: string | null; created_at: number };

export async function listActivity(f: { actor?: string; target?: string; action?: string }, limit = 200): Promise<Activity[]> {
  const env = await adminEnv();
  const where: string[] = [];
  const args: unknown[] = [];
  if (f.actor) {
    where.push('actor_email = ?');
    args.push(f.actor.toLowerCase());
  }
  if (f.target) {
    where.push('target = ?');
    args.push(f.target);
  }
  if (f.action) {
    where.push('action LIKE ?');
    args.push(`${f.action.replace(/[%_]/g, '')}%`);
  }
  const { results } = await env.DB.prepare(
    `SELECT id, actor_email, actor_role, action, target, detail, created_at FROM staff_activity ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY created_at DESC LIMIT ?`,
  )
    .bind(...args, limit)
    .all<Activity>();
  return results;
}
