'use client';

import { useState } from 'react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { useNow, useStored, writeStored } from '@/lib/client-stores';
import { CITIES, LABELS, METHOD_NAMES, SALAH, methodFor, type PrayerName } from '@/lib/prayer';
import { ALERTS_KEY, DEFAULT_ALERTS, notify, upcomingAlerts, type AlertSettings } from '@/lib/prayer-alerts';

const BEFORE = [0, 10, 15, 30] as const;

/** Turn on prayer alerts in this browser: choose the place, the prayers and an optional reminder. */
export function AlertsPanel() {
  const settings = useStored<AlertSettings>(ALERTS_KEY) ?? DEFAULT_ALERTS;
  const [status, setStatus] = useState('');
  const save = (next: Partial<AlertSettings>) => writeStored(ALERTS_KEY, { ...settings, ...next });
  const supported = typeof window !== 'undefined' && 'Notification' in window;

  const turnOn = async () => {
    if (!supported) return setStatus('This browser can’t show notifications.');
    const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
    if (permission !== 'granted') return setStatus('Notifications are blocked for this site. Allow them in your browser’s site settings, then try again.');
    if ('serviceWorker' in navigator) await navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    save({ enabled: true, place: settings.place ?? { name: 'Makkah', lat: 21.4225, lng: 39.8262, country: 'SA', tz: 'Asia/Riyadh' } });
    setStatus('');
  };

  const useHere = () => {
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => {
        const near = CITIES.map((c) => ({ c, d: Math.hypot(c.lat - coords.latitude, (c.lng - coords.longitude) * Math.cos((coords.latitude * Math.PI) / 180)) * 111 })).sort(
          (a, b) => a.d - b.d,
        )[0];
        save({
          place: {
            name: near && near.d < 250 ? `near ${near.c.name}` : 'your location',
            lat: Math.round(coords.latitude * 100) / 100,
            lng: Math.round(coords.longitude * 100) / 100,
            country: near && near.d < 250 ? near.c.country : undefined,
            tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
          },
        });
      },
      () => setStatus('Location wasn’t shared. Choose a city instead.'),
      { maximumAge: 600_000, timeout: 10_000 },
    );
  };

  const toggle = (p: PrayerName) =>
    save({ prayers: settings.prayers.includes(p) ? settings.prayers.filter((x) => x !== p) : SALAH.filter((x) => x === p || settings.prayers.includes(x)) });

  const now = useNow();
  const next = now === null ? undefined : upcomingAlerts(settings, new Date(now))[0];

  return (
    <section aria-labelledby="alerts-title" className="rounded-[32px] border border-hairline bg-card p-6 sm:p-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-md">
          <h2 id="alerts-title" className="flex items-center gap-3 text-[24px] font-semibold tracking-[-0.02em] text-ink">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4.5a2 2 0 0 0 4 0" />
            </svg>
            Prayer alerts in this browser
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-ink-2">
            A notification at each prayer while Rattil Quran is open in a tab, even in the background. For alerts with the adhan when your browser
            is closed, use the app.
          </p>
        </div>
        {settings.enabled ? (
          <Button variant="secondary" onClick={() => save({ enabled: false })}>
            Turn off
          </Button>
        ) : (
          <Button onClick={turnOn}>Turn on alerts</Button>
        )}
      </div>

      {settings.enabled && settings.place && (
        <div className="mt-8 space-y-6">
          <div>
            <p className="text-[14px] text-ink-2">Where</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Select
                label="City for prayer alerts"
                value={CITIES.find((c) => c.name === settings.place?.name)?.slug ?? 'here'}
                options={[
                  ...(CITIES.some((c) => c.name === settings.place?.name) ? [] : [{ value: 'here', label: settings.place.name }]),
                  ...CITIES.map((c) => ({ value: c.slug, label: c.name, hint: c.countryName })),
                ]}
                onChange={(slug) => {
                  const c = CITIES.find((x) => x.slug === slug);
                  if (c) save({ place: { name: c.name, lat: c.lat, lng: c.lng, country: c.country, tz: c.tz } });
                }}
                className="w-64"
              />
              <Button variant="secondary" onClick={useHere}>
                Use where I am
              </Button>
            </div>
            <p className="mt-2 text-[13px] text-ink-3">Times by the {METHOD_NAMES[methodFor(settings.place.country)]} method. Your location stays in this browser.</p>
          </div>

          <fieldset>
            <legend className="text-[14px] text-ink-2">Which prayers</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {SALAH.map((p) => (
                <Chip key={p} selected={settings.prayers.includes(p)} onClick={() => toggle(p)}>
                  {LABELS[p].en}
                </Chip>
              ))}
            </div>
          </fieldset>

          <div>
            <p className="text-[14px] text-ink-2" id="before-label">
              Reminder before
            </p>
            <Segmented
              label="Reminder before"
              value={String(settings.before)}
              options={BEFORE.map((m) => ({ value: String(m), label: m ? `${m} min` : 'None' }))}
              onChange={(v) => save({ before: Number(v) as AlertSettings['before'] })}
              className="mt-2"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-divider pt-6">
            <Button variant="secondary" size="sm" onClick={() => notify({ title: 'Rattil Quran', body: 'Prayer alerts are working in this browser.', tag: 'test' })}>
              Send a test
            </Button>
            {next && (
              <p className="text-[14px] text-ink-2" suppressHydrationWarning>
                Next alert at {new Date(next.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: settings.place.tz })}:{' '}
                {next.title}
              </p>
            )}
          </div>
        </div>
      )}
      {status && (
        <Alert tone="error" className="mt-5">
          {status}
        </Alert>
      )}
    </section>
  );
}
