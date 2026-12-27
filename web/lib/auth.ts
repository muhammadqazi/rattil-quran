import 'server-only';

import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';

import { db, schema } from '@/db';

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } }
    : {};
const apple =
  process.env.APPLE_CLIENT_ID && process.env.APPLE_CLIENT_SECRET
    ? { apple: { clientId: process.env.APPLE_CLIENT_ID, clientSecret: process.env.APPLE_CLIENT_SECRET } }
    : {};

/**
 * Accounts are optional: everything on the site works signed out. Signing in keeps bookmarks
 * across devices, and gives writers and moderators their tools. We keep as little as sign-in
 * needs: no IP addresses, no telemetry.
 */
export const auth = betterAuth({
  appName: 'Rattil Quran',
  database: drizzleAdapter(db, { provider: 'sqlite', schema }),
  emailAndPassword: { enabled: true, minPasswordLength: 10 },
  socialProviders: { ...google, ...apple },
  user: {
    additionalFields: {
      role: { type: 'string', defaultValue: 'reader', input: false },
    },
  },
  advanced: { ipAddress: { disableIpTracking: true } },
  telemetry: { enabled: false },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
export const socialProviders = { google: 'google' in google, apple: 'apple' in apple };
