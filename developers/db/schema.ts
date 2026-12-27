import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * The tables of D1 `rattil-developers`, as created by migrations/ (0001_init.sql, 0002_account_limits.sql, 0003_abuse_guard.sql). Change both together.
 * The API Worker (api/) reads api_key joined to user, writes api_key.last_used_on and abuse_event, and its
 * hourly abuse guard sets and lifts user.suspended_until / suspend_reason.
 */

const timestamps = {
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`)
    .$onUpdate(() => new Date()),
};

// ---- Better Auth tables (user, session, account, verification).
export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  role: text('role').notNull().default('developer'),
  /** Set by hand for someone who breaks the terms: no sign-in, no new keys, and the API refuses their keys. */
  banned: integer('banned', { mode: 'boolean' }).notNull().default(false),
  /** Requests a UTC day for the whole account, across all of its keys. Raised by hand for a busy app. */
  dayLimit: integer('day_limit').notNull().default(5000),
  /** ms; while in the future the account is suspended: its keys don't work and it can't create keys. Null = not suspended. */
  suspendedUntil: integer('suspended_until'),
  /** Why, shown on the dashboard (set with suspended_until, or by hand with banned). */
  suspendReason: text('suspend_reason'),
  ...timestamps,
});

export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    ...timestamps,
  },
  (t) => [index('session_user').on(t.userId)],
);

export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
    refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
    scope: text('scope'),
    password: text('password'),
    ...timestamps,
  },
  (t) => [index('account_user').on(t.userId)],
);

export const verification = sqliteTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    ...timestamps,
  },
  (t) => [index('verification_identifier').on(t.identifier)],
);

// ---- API keys. Only the SHA-256 of a key is kept, never the key.
export const apiKey = sqliteTable(
  'api_key',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    prefix: text('prefix').notNull(),
    hash: text('hash').notNull().unique(),
    /** ms */
    createdAt: integer('created_at').notNull(),
    /** 'YYYY-MM-DD' UTC, written once a day by the API Worker. */
    lastUsedOn: text('last_used_on'),
    /** ms; null = active */
    revokedAt: integer('revoked_at'),
  },
  (t) => [index('api_key_user').on(t.userId)],
);

// ---- What the API Worker's abuse guard saw and did (api/src/guard.ts). Read here only to delete an
// account's rows with the account.
export const abuseEvent = sqliteTable(
  'abuse_event',
  {
    id: text('id').primaryKey(),
    kind: text('kind').notNull(),
    userId: text('user_id'),
    detail: text('detail'),
    /** ms */
    createdAt: integer('created_at').notNull(),
  },
  (t) => [index('abuse_event_kind').on(t.kind, t.createdAt)],
);
