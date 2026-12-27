/**
 * Security headers for every response. Two places send them, because on Cloudflare the static
 * files (/_next/static, public/) are answered by Workers Assets without running the Worker:
 * - next.config.ts headers() covers everything the Worker answers (pages, redirects, images);
 * - public/_headers covers the static files. Keep its `/*` block the same as SECURITY_HEADERS.
 *
 * The Content-Security-Policy is sent on pages only (next.config.ts). A worker script takes its CSP
 * from its own response, and MapLibre's worker (public/maplibre-gl-worker.mjs) fetches the map
 * tiles itself, so a page policy on the static files would block the tiles.
 */

const dev = process.env.NODE_ENV === 'development';

/**
 * What the pages load:
 * - scripts: our own bundles (GSAP, ogl, motion and MapLibre are bundled), Cloudflare Turnstile.
 *   'unsafe-inline' stays: Next writes each page's data as inline scripts (self.__next_f.push), and
 *   a nonce would make every one of the ~10,800 prerendered pages render per request. Hashes can't
 *   cover those scripts, and adding any hash or nonce would switch 'unsafe-inline' off.
 * - styles: our CSS (next/font is self-hosted) and style="" attributes React renders.
 * - images: our own, data:/blob: (photo preview, map markers), mosque photos, map raster tiles.
 * - audio: mp3quran.net (server8.mp3quran.net redirects to cdn.mp3quran.net).
 * - fetches: our own (Nearby mosques is a Server Action on our own origin), OpenFreeMap (style, tiles,
 *   sprites, glyphs), Turnstile. Directions links to Google and Apple Maps are navigations, not fetches.
 * - workers: MapLibre's (same origin), the prayer-alert service worker (/sw.js).
 * - frames: Turnstile's challenge only.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://photos.ratilquran.com https://tiles.openfreemap.org",
  "font-src 'self'",
  "media-src 'self' https://*.mp3quran.net",
  `connect-src 'self' https://tiles.openfreemap.org https://challenges.cloudflare.com${dev ? ' ws: wss:' : ''}`,
  "worker-src 'self'",
  'frame-src https://challenges.cloudflare.com',
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(dev ? [] : ['upgrade-insecure-requests']),
].join('; ');

/**
 * Location is used by prayer times, the Qibla compass, Add a mosque and Nearby mosques. The compass also reads the
 * device's orientation, which Chrome gates behind accelerometer, gyroscope and magnetometer, so
 * those are left alone. Autoplay is left alone too (the player resumes after a reciter change).
 */
const PERMISSIONS = [
  'geolocation=(self)',
  'camera=()',
  'microphone=()',
  'payment=()',
  'usb=()',
  'serial=()',
  'bluetooth=()',
  'hid=()',
  'midi=()',
  'display-capture=()',
  'browsing-topics=()',
].join(', ');

/** Sent with every response, static or not. */
export const SECURITY_HEADERS = [
  // No preload yet: that is hard to undo.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: PERMISSIONS },
  // Fine while accounts are off; a sign-in popup (OAuth) would need 'same-origin-allow-popups'.
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

/** Pages, and anything else the Worker answers. */
export const PAGE_HEADERS = [...SECURITY_HEADERS, { key: 'Content-Security-Policy', value: CSP }];
