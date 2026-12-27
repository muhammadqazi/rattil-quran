import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';

import { getAuth } from '@/lib/auth';

import { can, FRESH_SIGN_IN_MS, isStaffRole, PACE, type Permission, type StaffRole } from './roles';

/**
 * The guard in front of every admin page and action. The role is read from D1 on each request (never
 * from the session cookie), so removing someone from the staff, or banning them, takes effect at once.
 */
export type Staff = { id: string; name: string; email: string; role: StaffRole; signedInAt: number };

export async function adminEnv(): Promise<CloudflareEnv> {
  return (await getCloudflareContext({ async: true })).env;
}

/** The signed-in staff member, or null (not signed in, not staff, banned, or email not verified). */
export async function currentStaff(): Promise<Staff | null> {
  const h = await headers();
  const env = await adminEnv();
  if (!env.BETTER_AUTH_SECRET) return null;
  const session = await (await getAuth()).api.getSession({ headers: h });
  if (!session) return null;
  const row = await env.DB.prepare('SELECT id, name, email, role, banned, email_verified FROM "user" WHERE id = ?')
    .bind(session.user.id)
    .first<{ id: string; name: string; email: string; role: string; banned: number; email_verified: number }>();
  if (!row || row.banned || !row.email_verified || !isStaffRole(row.role)) return null;
  return { id: row.id, name: row.name, email: row.email, role: row.role, signedInAt: new Date(session.session.createdAt).getTime() };
}

/** For pages: staff with this permission, or the sign-in page (signed out) or a plain 404 (anyone else). */
export async function requireStaff(permission: Permission): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff) {
    const h = await headers();
    const env = await adminEnv();
    const signedIn = env.BETTER_AUTH_SECRET ? await (await getAuth()).api.getSession({ headers: h }) : null;
    if (!signedIn) redirect('/sign-in?next=/admin');
    notFound();
  }
  if (!can(staff.role, permission)) notFound();
  return staff;
}

export class Refused extends Error {}

export type Pace = 'change' | 'approval' | 'sensitive';

/**
 * For actions: staff with this permission who are within their pace (roles.ts PACE). 'sensitive' (team
 * and developer accounts) also needs a sign-in from the last 12 hours. Throws Refused with a message
 * for the person.
 */
export async function staffFor(permission: Permission, pace: Pace = 'change'): Promise<Staff> {
  const staff = await currentStaff();
  if (!staff || !can(staff.role, permission)) throw new Refused('You don’t have access to do that.');
  if (pace === 'sensitive' && Date.now() - staff.signedInAt > FRESH_SIGN_IN_MS)
    throw new Refused('For this, sign out and sign in again first (your sign-in is more than 12 hours old).');
  const env = await adminEnv();
  const now = Date.now();
  const limits = PACE[staff.role];
  const row = await env.DB.prepare(
    `SELECT
       SUM(created_at > ?) AS minute,
       SUM(created_at > ?) AS hour,
       SUM(created_at > ? AND action = 'request.approve') AS approvals
     FROM staff_activity WHERE actor_id = ? AND created_at > ?`,
  )
    .bind(now - 60_000, now - 3_600_000, now - 86_400_000, staff.id, now - 86_400_000)
    .first<{ minute: number | null; hour: number | null; approvals: number | null }>();
  if ((row?.minute ?? 0) >= limits.perMinute) throw new Refused('That’s a lot of changes in a minute. Wait a moment and try again.');
  if ((row?.hour ?? 0) >= limits.perHour) throw new Refused('You’ve reached the changes allowed in an hour. Try again later.');
  if (pace === 'approval' && (row?.approvals ?? 0) >= limits.approvalsPerDay)
    throw new Refused('You’ve accepted as many mosques as allowed today. Try again tomorrow.');
  return staff;
}

/** One line in the activity log. Every change made in the panel writes one. */
export async function logActivity(staff: Staff, action: string, target: string | null, detail?: unknown): Promise<void> {
  const env = await adminEnv();
  await env.DB.prepare(
    'INSERT INTO staff_activity (id, actor_id, actor_email, actor_role, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(crypto.randomUUID(), staff.id, staff.email, staff.role, action, target, detail === undefined ? null : JSON.stringify(detail).slice(0, 8000), Date.now())
    .run();
}

/** Random hex for ids and tokens. */
export function randomHex(bytes: number): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
