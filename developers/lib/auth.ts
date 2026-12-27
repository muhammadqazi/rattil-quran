import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { captcha } from 'better-auth/plugins';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';

import * as schema from '@/db/schema';

/** Which sign-in buttons to show, and the Turnstile site key (public) when Turnstile is on. */
export type SignInSetup = { google: boolean; github: boolean; turnstileSiteKey: string | null };

export function signInSetup(env: CloudflareEnv): SignInSetup {
  // No buttons until Better Auth's own secret is set too.
  const ready = Boolean(env.BETTER_AUTH_SECRET);
  return {
    google: ready && Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    github: ready && Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
    turnstileSiteKey: env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY ? env.TURNSTILE_SITE_KEY : null,
  };
}

function makeAuth(env: CloudflareEnv) {
  const db = drizzle(env.DB, { schema });
  const setup = signInSetup(env);
  const baseURL = env.BETTER_AUTH_URL ?? 'https://developers.ratilquran.com';

  return betterAuth({
    appName: 'Rattil Quran Developers',
    baseURL,
    secret: env.BETTER_AUTH_SECRET,
    // Only this site may start a sign-in or pass a callbackURL (Better Auth checks Origin and the
    // callback/redirect URLs against this list).
    trustedOrigins: [baseURL],
    // A week, renewed at most once a day while in use. No cookie cache: each request reads the session
    // row, so signing out, deleting the account or a ban takes effect at once.
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    // D1 has no interactive transactions; the adapter runs each step on its own.
    database: drizzleAdapter(db, { provider: 'sqlite', schema, transaction: false }),
    // Google and GitHub only: no passwords to keep, no emails to send.
    emailAndPassword: { enabled: false },
    socialProviders: {
      ...(setup.google && { google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET! } }),
      ...(setup.github && { github: { clientId: env.GITHUB_CLIENT_ID!, clientSecret: env.GITHUB_CLIENT_SECRET! } }),
    },
    user: {
      additionalFields: {
        role: { type: 'string', defaultValue: 'developer', input: false },
        banned: { type: 'boolean', defaultValue: false, input: false },
      },
    },
    databaseHooks: {
      session: {
        create: {
          // Someone banned for breaking the terms can't sign in again. A suspension (temporary, often
          // automatic) doesn't stop sign-in, so the dashboard can say why and until when; it stops the
          // keys and new keys instead (lib/api-keys.ts, the API's key check).
          before: async (session) => {
            const row = await db.query.user.findFirst({ columns: { banned: true }, where: eq(schema.user.id, session.userId) });
            if (row?.banned) throw new APIError('FORBIDDEN', { message: 'This account has been suspended.' });
          },
        },
      },
    },
    // We keep no network addresses (the session's ip_address column stays empty) and send no telemetry.
    // Cookies: httpOnly, SameSite=Lax and Secure with the __Secure- prefix (Better Auth's defaults for an
    // https baseURL, stated here so a change of defaults can't loosen them). OAuth state and PKCE stay
    // at Better Auth's defaults (state checked against its cookie; PKCE for Google and GitHub).
    advanced: {
      ipAddress: { disableIpTracking: true },
      useSecureCookies: baseURL.startsWith('https://'),
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', secure: baseURL.startsWith('https://') },
    },
    // Better Auth's own rate limit keys its counts by network address; with IP tracking off it skips
    // every request (and in memory it would only count per isolate). Abuse of the sign-in endpoints is
    // held back by Turnstile before each sign-in and Cloudflare's edge rule (100 requests in 10 s per
    // address on POSTs), neither of which stores an address.
    rateLimit: { enabled: false },
    telemetry: { enabled: false },
    plugins: [
      // A Turnstile check before each Google/GitHub sign-in, so scripts can't open accounts in bulk.
      ...(setup.turnstileSiteKey
        ? [
            captcha({
              provider: 'cloudflare-turnstile',
              secretKey: env.TURNSTILE_SECRET_KEY!,
              endpoints: ['/sign-in/social'],
              // The widget's action; Cloudflare's test keys (1x0000…, for local use) answer without one.
              expectedAction: /^[123]x0{10}/.test(env.TURNSTILE_SECRET_KEY!) ? undefined : 'sign-in',
            }),
          ]
        : []),
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof makeAuth>;
const cache = new WeakMap<CloudflareEnv, Auth>();

/** Better Auth for this request's bindings (D1 and the secrets exist only inside a request). */
export async function getAuth(): Promise<Auth> {
  const { env } = await getCloudflareContext({ async: true });
  let auth = cache.get(env);
  if (!auth) {
    auth = makeAuth(env);
    cache.set(env, auth);
  }
  return auth;
}
