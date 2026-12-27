'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';

import * as keys from '@/lib/api-keys';
import { getAuth } from '@/lib/auth';
import { isLocale, localize, type Locale } from '@/lib/i18n';
import { cleanKeyName } from '@/lib/keys';
import { currentUser } from '@/lib/session';

// Every action checks the session itself: server actions can be called directly, not only from the page.
// They can't read the page's language, so they return codes (worded in lib/ui.ts by the panels) and
// take the language for their redirects as an argument.

export type CreateState =
  | { status: 'idle' }
  | { status: 'error'; reason: 'session' | 'name' | 'banned' | 'suspended' | 'limit' | 'daily' }
  | { status: 'created'; key: string; prefix: string; name: string };

/** The language a client passed, or English if it isn't one of ours. */
const langOr = (lang: unknown): Locale => (isLocale(lang) ? lang : 'en');

export async function createKeyAction(_prev: CreateState, form: FormData): Promise<CreateState> {
  const user = await currentUser();
  if (!user) return { status: 'error', reason: 'session' };
  const name = cleanKeyName(form.get('name'));
  if (!name) return { status: 'error', reason: 'name' };
  const result = await keys.createKey(user.id, name);
  if (!result.ok) return { status: 'error', reason: result.reason };
  revalidatePath('/[lang]/dashboard', 'page');
  return { status: 'created', key: result.key, prefix: result.prefix, name: result.name };
}

export async function revokeKeyAction(keyId: string): Promise<{ ok: boolean }> {
  const user = await currentUser();
  if (!user || typeof keyId !== 'string') return { ok: false };
  const ok = await keys.revokeKey(user.id, keyId);
  revalidatePath('/[lang]/dashboard', 'page');
  return { ok };
}

export async function signOutAction(lang: Locale): Promise<void> {
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() });
  redirect(localize(langOr(lang), '/'));
}

export async function deleteAccountAction(lang: Locale): Promise<void> {
  const home = localize(langOr(lang), '/');
  const user = await currentUser();
  if (!user) redirect(localize(langOr(lang), '/sign-in'));
  const auth = await getAuth();
  // Ends the session and clears its cookie, then deletes everything that was theirs.
  await auth.api.signOut({ headers: await headers() });
  await keys.deleteUser(user.id);
  redirect(home);
}
