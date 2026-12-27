'use client';

import { LABELS, SALAH, clockIn, timesOn, type PrayerName } from './prayer';

/** Browser prayer alerts: everything is kept in this browser; nothing is sent anywhere. */
export const ALERTS_KEY = 'rattil.alerts';

export type AlertPlace = { name: string; lat: number; lng: number; country?: string; tz: string };
export type AlertSettings = {
  enabled: boolean;
  place: AlertPlace | null;
  prayers: PrayerName[];
  /** Minutes before each prayer for a reminder, or 0 for none. */
  before: 0 | 10 | 15 | 30;
};

export const DEFAULT_ALERTS: AlertSettings = { enabled: false, place: null, prayers: [...SALAH], before: 0 };

function dayIn(tz: string, at: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: n('year'), m: n('month'), d: n('day') };
}

export type Alert = { at: number; tag: string; title: string; body: string };

/** The alerts still to come today and tomorrow, in order. */
export function upcomingAlerts(s: AlertSettings, now = new Date()): Alert[] {
  if (!s.enabled || !s.place) return [];
  const { lat, lng, country, tz, name } = s.place;
  const out: Alert[] = [];
  for (const offset of [0, 1]) {
    const day = dayIn(tz, new Date(now.getTime() + offset * 86_400_000));
    const t = timesOn(lat, lng, day.y, day.m, day.d, { country });
    for (const p of s.prayers) {
      const at = t[p].getTime();
      const key = `${day.y}-${day.m}-${day.d}-${p}`;
      out.push({ at, tag: `prayer-${key}`, title: `${LABELS[p].en} ${LABELS[p].ar}`, body: `It’s time for ${LABELS[p].en} in ${name}, ${clockIn(t[p], tz)}.` });
      if (s.before) {
        out.push({ at: at - s.before * 60_000, tag: `before-${key}`, title: `${LABELS[p].en} in ${s.before} minutes`, body: `${LABELS[p].en} in ${name} is at ${clockIn(t[p], tz)}.` });
      }
    }
  }
  return out.filter((a) => a.at > now.getTime()).sort((a, b) => a.at - b.at);
}

/** Show a notification through the service worker (needed on phones), or directly. */
export async function notify(a: Pick<Alert, 'title' | 'body' | 'tag'>) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const options: NotificationOptions = { body: a.body, tag: a.tag, icon: '/icon-192.png', badge: '/icon-192.png', data: { url: '/prayer-times' } };
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  if (reg) await reg.showNotification(a.title, options);
  else new Notification(a.title, options);
}
