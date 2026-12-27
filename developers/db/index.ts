import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';
import { drizzle } from 'drizzle-orm/d1';

import * as schema from './schema';

export type DB = ReturnType<typeof makeDb>;
const makeDb = (d1: D1Database) => drizzle(d1, { schema });

const cache = new WeakMap<D1Database, DB>();

/** Drizzle over the D1 binding `DB`. Only inside a request: the binding exists only there. */
export async function getDb(): Promise<DB> {
  const { env } = await getCloudflareContext({ async: true });
  let db = cache.get(env.DB);
  if (!db) {
    db = makeDb(env.DB);
    cache.set(env.DB, db);
  }
  return db;
}

export { schema };
