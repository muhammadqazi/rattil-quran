import 'server-only';

import { headers } from 'next/headers';
import { forbidden, redirect } from 'next/navigation';

import type { Role } from '@/db/schema';

import { auth } from './auth';

export type CurrentUser = { id: string; name: string; email: string; role: Role };

/** The signed-in person, or null. Reads the request, so call it inside a <Suspense> boundary. */
export async function currentUser(): Promise<CurrentUser | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, email } = session.user;
  return { id, name, email, role: ((session.user as { role?: Role }).role ?? 'reader') as Role };
}

export async function requireUser(next = '/dashboard'): Promise<CurrentUser> {
  const user = await currentUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
  return user;
}

const RANK: Record<Role, number> = { reader: 0, author: 1, moderator: 2, admin: 3 };
export const atLeast = (user: CurrentUser | null, role: Role) => !!user && RANK[user.role] >= RANK[role];

/** For pages and actions that need a role: signed out goes to sign-in, too low gets 403. */
export async function requireRole(role: Role, next?: string): Promise<CurrentUser> {
  const user = await requireUser(next);
  if (!atLeast(user, role)) forbidden();
  return user;
}
