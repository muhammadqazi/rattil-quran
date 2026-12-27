/**
 * Security headers for every response. Two places send them, because on Cloudflare the static files
 * (/_next/static, public/) are answered by Workers Assets without running the Worker:
 * - next.config.ts headers() covers everything the Worker answers (pages, prerendered or not, redirects,
 *   /api/auth, the share images);
 * - public/_headers covers the static files. Keep its `/*` block the same as SECURITY_HEADERS
 *   (lib/security-headers.test.ts checks it).
 * The Content-Security-Policy goes on what the Worker answers only: the static files are scripts, styles,
 * fonts and text, which a page policy doesn't govern.
 */

const dev = process.env.NODE_ENV === 'development';

/**
 * What the pages load:
 * - scripts: our own bundles, and Cloudflare Turnstile on the sign-in page. 'unsafe-inline' stays: Next
 *   writes each page's data as inline scripts (self.__next_f.push), and so does the theme script in
 *   app/[lang]/layout.tsx. A nonce would need every page rendered per request, but the docs, reference,
 *   terms and privacy pages are prerendered (content/ can't be read at run time); a hash for the theme
 *   script would switch 'unsafe-inline' off and block Next's own inline scripts.
 * - styles: our CSS (next/font is self-hosted) and the style="" attributes React renders.
 * - images: our own, data: URLs, the Google or GitHub picture on the dashboard, and mosque photos in /admin.
 * - fetches: our own (server actions, page data, /api/auth), Turnstile.
 * - frames: Turnstile's challenge only. Nobody may frame us.
 * - forms: our own (server actions). Signing in with Google or GitHub is a same-origin fetch to
 *   /api/auth/sign-in/social and then a top-level navigation (window.location) to the provider, which
 *   neither connect-src nor form-action governs; the provider sends the browser back to /api/auth/callback.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://lh3.googleusercontent.com https://avatars.githubusercontent.com https://photos.ratilquran.com",
  "font-src 'self'",
  `connect-src 'self' https://challenges.cloudflare.com${dev ? ' ws: wss:' : ''}`,
  'frame-src https://challenges.cloudflare.com',
  "worker-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** The site uses none of these. */
const PERMISSIONS = [
  'camera=()',
  'microphone=()',
  'geolocation=()',
  'payment=()',
  'usb=()',
  'serial=()',
  'bluetooth=()',
  'hid=()',
  'midi=()',
  'display-capture=()',
  'accelerometer=()',
  'gyroscope=()',
  'magnetometer=()',
  'browsing-topics=()',
].join(', ');

/** Sent with every response, static or not. */
export const SECURITY_HEADERS = [
  // No preload: that is hard to undo.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: PERMISSIONS },
  // Sign-in is a full-page redirect, not a popup, so nothing needs a window.opener across origins.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

/** Everything the Worker answers. */
export const PAGE_HEADERS = [...SECURITY_HEADERS, { key: 'Content-Security-Policy', value: CSP }];
