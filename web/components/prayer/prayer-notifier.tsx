'use client';

import { useEffect } from 'react';

import { useStored } from '@/lib/client-stores';
import { ALERTS_KEY, DEFAULT_ALERTS, notify, upcomingAlerts, type AlertSettings } from '@/lib/prayer-alerts';

/**
 * Raises the reader's prayer alerts while any Rattil tab is open. Each alert has a tag, so several
 * open tabs show it once. Timers are re-planned when the tab wakes, since browsers slow them down.
 */
export function PrayerNotifier() {
  const settings = useStored<AlertSettings>(ALERTS_KEY) ?? DEFAULT_ALERTS;
  const key = JSON.stringify(settings);

  useEffect(() => {
    const s: AlertSettings = JSON.parse(key);
    if (!s.enabled || !s.place) return;
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

    let timer: number | undefined;
    const plan = () => {
      window.clearTimeout(timer);
      const next = upcomingAlerts(s)[0];
      if (!next) return;
      // Re-check at least every 10 minutes; a sleeping laptop can miss a long timer.
      const wait = Math.min(next.at - Date.now() + 50, 10 * 60_000);
      timer = window.setTimeout(() => {
        if (Date.now() >= next.at) notify(next).finally(plan);
        else plan();
      }, Math.max(0, wait));
    };
    plan();
    const wake = () => document.visibilityState === 'visible' && plan();
    document.addEventListener('visibilitychange', wake);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [key]);

  return null;
}
