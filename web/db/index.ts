import 'server-only';

import { createClient, type Client } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';

import * as schema from './schema';

/**
 * SQLite through libSQL: a local file in development (DATABASE_URL=file:local.db), a hosted
 * libSQL database (Turso) in production, with no code change.
 */
/** Whether there is a database to talk to: in production only when DATABASE_URL is set. */
export const hasDatabase = Boolean(process.env.DATABASE_URL) || process.env.NODE_ENV !== 'production';

// Without a database, a client that refuses each query. Creating a real one there fails as the
// module loads (no local file on Vercel; on Cloudflare libSQL only speaks HTTP) and takes down
// every route that imports this, the sitemap included.
const none = new Proxy({} as Client, {
  get: (_, key) => (key === 'then' ? undefined : () => Promise.reject(new Error('No database configured'))),
});

const client = hasDatabase
  ? createClient({ url: process.env.DATABASE_URL || 'file:local.db', authToken: process.env.DATABASE_AUTH_TOKEN })
  : none;

export const db = drizzle(client, { schema });
export { schema };
