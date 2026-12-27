'use client';

import { useEffect, useState } from 'react';

import { useI18n } from '@/components/i18n';
import { LANGUAGES } from '@/lib/i18n/config';
import type { Dict } from '@/lib/i18n/dictionaries/en';
import { fmt } from '@/lib/i18n/fmt';
import { kmToKaaba, qibla } from '@/lib/prayer';

type OrientationWithCompass = DeviceOrientationEvent & { webkitCompassHeading?: number };
type PermissionAPI = { requestPermission?: () => Promise<'granted' | 'denied'> };

/**
 * The Qibla from where you are. On a phone the dial turns with the compass, so the Qibla mark
 * points at the Kaaba; elsewhere it shows the bearing from true north.
 */
export function QiblaCompass({ t }: { t: Dict['tools']['qibla'] }) {
  const { lang } = useI18n();
  const tag = LANGUAGES[lang].tag;
  const [spot, setSpot] = useState<{ lat: number; lng: number } | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'locating' | 'denied' | 'ready'>('idle');

  useEffect(() => {
    if (status !== 'ready') return;
    const onOrient = (e: Event) => {
      const o = e as OrientationWithCompass;
      if (typeof o.webkitCompassHeading === 'number') setHeading(o.webkitCompassHeading);
      else if (o.absolute && typeof o.alpha === 'number') setHeading((360 - o.alpha) % 360);
    };
    window.addEventListener('deviceorientationabsolute', onOrient);
    window.addEventListener('deviceorientation', onOrient);
    return () => {
      window.removeEventListener('deviceorientationabsolute', onOrient);
      window.removeEventListener('deviceorientation', onOrient);
    };
  }, [status]);

  const start = async () => {
    setStatus('locating');
    // iPhone asks for compass access, and only from a tap.
    const D = (typeof DeviceOrientationEvent !== 'undefined' ? DeviceOrientationEvent : undefined) as PermissionAPI | undefined;
    if (D?.requestPermission) await D.requestPermission().catch(() => 'denied');
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => {
        setSpot({ lat: coords.latitude, lng: coords.longitude });
        setStatus('ready');
      },
      () => setStatus('denied'),
      { maximumAge: 600_000, timeout: 10_000 },
    );
  };

  const bearing = spot ? qibla(spot.lat, spot.lng) : null;
  const dial = heading === null ? 0 : -heading;
  const facing = bearing !== null && heading !== null && Math.abs(((bearing - heading + 540) % 360) - 180) < 4;

  return (
    <div className="flex flex-col items-center">
      <div className="relative size-[min(80vw,340px)]">
        <div className="absolute inset-0 transition-transform duration-300 ease-out" style={{ transform: `rotate(${dial}deg)` }}>
          <svg viewBox="0 0 200 200" className="size-full" aria-hidden>
            <circle cx="100" cy="100" r="94" className="fill-surface stroke-hairline" strokeWidth="1" />
            {Array.from({ length: 72 }, (_, i) => {
              const a = (i * 5 * Math.PI) / 180;
              const long = i % 18 === 0;
              const r1 = long ? 80 : 86;
              return (
                <line
                  key={i}
                  x1={Math.round((100 + r1 * Math.sin(a)) * 100) / 100}
                  y1={Math.round((100 - r1 * Math.cos(a)) * 100) / 100}
                  x2={Math.round((100 + 92 * Math.sin(a)) * 100) / 100}
                  y2={Math.round((100 - 92 * Math.cos(a)) * 100) / 100}
                  className="stroke-ink-3"
                  strokeWidth={long ? 1.2 : 0.6}
                />
              );
            })}
            {t.letters.map((d, i) => (
              <text key={i} x={Math.round(100 + 68 * Math.sin((i * Math.PI) / 2))} y={Math.round(104 - 68 * Math.cos((i * Math.PI) / 2))} textAnchor="middle" className={`text-[12px] ${i === 0 ? 'fill-accent' : 'fill-ink-2'}`}>
                {d}
              </text>
            ))}
            {bearing !== null && (
              <g transform={`rotate(${bearing} 100 100)`}>
                <line x1="100" y1="100" x2="100" y2="22" className="stroke-accent" strokeWidth="2" strokeLinecap="round" />
                <rect x="93" y="12" width="14" height="14" className="fill-accent" />
              </g>
            )}
            <circle cx="100" cy="100" r="4" className="fill-ink" />
          </svg>
        </div>
      </div>

      <div className="mt-8 text-center" aria-live="polite">
        {bearing !== null && spot ? (
          <>
            <p className="text-[34px] font-semibold tabular-nums text-ink">{Math.round(bearing).toLocaleString(tag)}°</p>
            <p className="mt-1 text-[16px] text-ink-2">
              {facing
                ? t.facing
                : fmt(t.towards, { dir: t.directions[Math.round(bearing / 45) % 8], km: Math.round(kmToKaaba(spot.lat, spot.lng)).toLocaleString(tag) })}
            </p>
            {heading === null && <p className="mt-2 text-[14px] text-ink-3">{t.noCompass}</p>}
          </>
        ) : (
          <button
            type="button"
            onClick={start}
            disabled={status === 'locating'}
            className="rounded-full bg-accent px-6 py-3 text-[16px] font-semibold text-on-accent transition-transform duration-150 active:scale-[0.97] disabled:opacity-60">
            {status === 'locating' ? t.finding : t.find}
          </button>
        )}
        {status === 'denied' && <p className="mt-3 text-[14px] text-ink-3">{t.denied}</p>}
        <p className="mt-4 text-[12px] text-ink-3">{t.private}</p>
      </div>
    </div>
  );
}
