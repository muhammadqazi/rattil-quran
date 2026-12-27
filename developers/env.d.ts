// Bindings and secrets of the Worker (wrangler.jsonc). Written by hand: `wrangler types` can't see
// the API Worker's Internal entrypoint, which lives in another project (api/).

/** What the API Worker's `Internal` entrypoint offers through the service binding `API`. */
interface RattilApiInternal {
  /** Requests per UTC day for each of the user's keys, for the last `days` days. */
  usage(userId: string, keyIds: string[], days: number): Promise<Record<string, { day: string; count: number }[]>>;
  /** Forgets the counts kept for the user (their account's day and each of their keys). */
  forget(userId: string): Promise<void>;
}

interface CloudflareEnv {
  DB: D1Database;
  /** rattil-mosques: mosques, mosque_photos, mosque_blocklist, mosque_submissions, reports, messages. Admin only. */
  MOSQUES_DB: D1Database;
  /** Private: photos sent with mosque requests. */
  UPLOADS: R2Bucket;
  /** Public at photos.ratilquran.com. */
  PHOTOS: R2Bucket;
  /** Cloudflare Email Sending: staff invitations. */
  EMAIL?: SendEmail;
  API?: Fetcher & RattilApiInternal;
  ASSETS: Fetcher;
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
}
