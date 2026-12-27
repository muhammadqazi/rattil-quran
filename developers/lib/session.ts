import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { getAuth } from './auth';
import { localize, type Locale } from './i18n';

export type CurrentUser = { id: string; name: string; email: string; image: string | null; banned: boolean };

/** The signed-in developer, or null. Reads the request, so only in dynamic pages and actions. */
export async function currentUser(): Promise<CurrentUser | null> {
  // headers() first: it marks the page as per-request before any binding is touched.
  const h = await headers();
  // Before the secrets are set, nobody can be signed in (and Better Auth refuses to start without its secret).
  const { env } = await getCloudflareContext({ async: true });
  if (!env.BETTER_AUTH_SECRET) return null;
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: h });
  if (!session) return null;
  const { id, name, email, image } = session.user;
  return { id, name, email, image: image ?? null, banned: Boolean((session.user as { banned?: boolean }).banned) };
}

/** The signed-in developer; anyone else goes to the sign-in page in `lang`. */
export async function requireUser(lang: Locale): Promise<CurrentUser> {
  const user = await currentUser();
  if (!user) redirect(localize(lang, '/sign-in'));
  return user;
}
