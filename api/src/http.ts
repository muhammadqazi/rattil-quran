// Answers: JSON, problem details (RFC 9457) and the headers every answer carries.

const DOCS = 'https://developers.ratilquran.com/docs/errors';

type Status = 400 | 401 | 404 | 405 | 429 | 500;

const TITLES: Record<Status, [slug: string, title: string]> = {
  400: ['bad-request', 'Bad request'],
  401: ['unauthorized', 'Missing or invalid API key'],
  404: ['not-found', 'Not found'],
  405: ['method-not-allowed', 'Method not allowed'],
  429: ['rate-limited', 'Too many requests'],
  500: ['server-error', 'Something went wrong on our side'],
};

export function json(body: unknown, status = 200, headers?: HeadersInit): Response {
  const response = new Response(JSON.stringify(body), { status, headers });
  response.headers.set('Content-Type', 'application/json; charset=utf-8');
  return response;
}

/** A problem details answer; `param` names the query parameter at fault (400 only). */
export function problem(status: Status, detail: string, extra: { param?: string; headers?: HeadersInit } = {}): Response {
  const [slug, title] = TITLES[status];
  const body = { type: `${DOCS}#${slug}`, title, status, detail, ...(extra.param ? { param: extra.param } : {}) };
  const response = new Response(JSON.stringify(body), { status, headers: extra.headers });
  response.headers.set('Content-Type', 'application/problem+json; charset=utf-8');
  return response;
}

/**
 * Sent on every answer. The API only ever answers JSON or plain text, so nothing in it may load or run
 * anything, or be framed; Cross-Origin-Resource-Policy stays cross-origin because web pages anywhere
 * may call it (with CORS below).
 */
export const SECURITY_HEADERS: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'cross-origin',
};

/** Headers on every answer: the security headers, not for search engines, readable from any web page. */
export function finish(response: Response): Response {
  const out = new Response(response.body, response);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) out.headers.set(name, value);
  out.headers.set('X-Robots-Tag', 'noindex');
  out.headers.set('Access-Control-Allow-Origin', '*');
  out.headers.set('Access-Control-Expose-Headers', 'X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After');
  return out;
}

/** The answer to a browser's CORS preflight. */
export const preflight = () =>
  new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, X-API-Key',
      'Access-Control-Max-Age': '86400',
    },
  });
