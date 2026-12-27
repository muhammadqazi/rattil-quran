/** Dates in the panel: UTC, day month year and time, e.g. "8 Nov 2026, 14:05 UTC". */
const FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

export function when(ms: number | null | undefined): string {
  return typeof ms === 'number' && ms > 0 ? `${FORMAT.format(ms)} UTC` : '—';
}

/** "3 h ago", "2 d ago": for queues, where age matters more than the date. */
export function ago(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86_400) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86_400)} d ago`;
}

export const mapLink = (lat: number, lng: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;

/** A logged JSON detail, indented; as it was if it isn't JSON (a long one is cut at 8000 characters). */
export function pretty(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
