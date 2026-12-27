import 'server-only';

import { getCloudflareContext } from '@opennextjs/cloudflare';

/**
 * The Cloudflare bindings the forms use (wrangler.jsonc), typed by hand for only what is called,
 * as lib/data.ts does for ASSETS. In next dev they are local stand-ins (next.config.ts).
 */
export type D1Result<T> = { results: T[] };
export type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
};
export type D1 = { prepare(sql: string): D1Statement };
export type R2 = {
  put(
    key: string,
    body: ArrayBuffer,
    options?: { httpMetadata?: { contentType?: string; contentDisposition?: string }; customMetadata?: Record<string, string> },
  ): Promise<unknown>;
};
export type RateLimit = { limit(options: { key: string }): Promise<{ success: boolean }> };
export type EmailAddress = { email: string; name?: string };
export type SendEmail = {
  send(message: { to: string | string[]; from: string | EmailAddress; replyTo?: string | EmailAddress; subject: string; text: string }): Promise<{ messageId: string }>;
};

/** Internal.nearby of the API Worker (api/src/index.ts), over the MOSQUE_API service binding. */
export type MosqueApi = {
  nearby(
    key: string,
    query: { lat: number; lng: number; radius?: number; limit?: number; kind?: 'mosque' | 'prayer_room' | null },
    visitor: string,
  ): Promise<{ status: number; body: unknown; limits?: { limit: number; remaining: number; reset: number }; retryAfter?: number }>;
};

export type Bindings = {
  MOSQUES_DB?: D1;
  MOSQUE_API?: MosqueApi;
  NEARBY_LIMIT?: RateLimit;
  RATTIL_API_KEY?: string;
  /** Place search: 10 a minute per visitor, and 50 a minute for the whole site towards Nominatim. */
  PLACE_LIMIT?: RateLimit;
  NOMINATIM_LIMIT?: RateLimit;
  /** "off" switches the place search off (a Worker variable, changed without a deploy). */
  PLACE_SEARCH?: string;
  UPLOADS?: R2;
  FORM_LIMIT?: RateLimit;
  EMAIL?: SendEmail;
  CONTACT_TO?: string;
  TURNSTILE_SECRET_KEY?: string;
};

/** The Worker's bindings, or null where there are none (next build without a context, a bare Node server). */
export async function bindings(): Promise<Bindings | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return env as unknown as Bindings;
  } catch {
    return null;
  }
}

/** A secret or variable: set on the Worker, or in .env.local while developing. */
export const secret = (env: Bindings | null, name: 'CONTACT_TO' | 'TURNSTILE_SECRET_KEY' | 'RATTIL_API_KEY') => (env?.[name] || process.env[name] || '').trim();
