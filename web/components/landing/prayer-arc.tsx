'use client';

import { useI18n } from '@/components/i18n';
import { en, type Dict } from '@/lib/i18n/dictionaries/en';
import { fmt } from '@/lib/i18n/fmt';

import { useMemo, useState } from 'react';

import { useNow } from '@/lib/client-stores';

import { CITIES, LABELS, PRAYERS, SALAH, clockIn, countdown, kmToKaaba, qibla, timesOn, type DayTimes } from '@/lib/prayer';

type Place = { name: string; lat: number; lng: number; country?: string; tz?: string };

const MAKKAH: Place = { name: 'Makkah', lat: 21.4225, lng: 39.8262, country: 'SA', tz: 'Asia/Riyadh' };

/** Nearest listed city within ~250 km lends its country (and so its calculation method). */
function nearestCountry(lat: number, lng: number) {
  let best: { d: number; country: string; name: string } | null = null;
  for (const c of CITIES) {
    const d = Math.hypot(c.lat - lat, (c.lng - lng) * Math.cos((lat * Math.PI) / 180)) * 111;
    if (!best || d < best.d) best = { d, country: c.country, name: c.name };
  }
  return best && best.d < 250 ? best : null;
}

function day(place: Place, now: Date): DayTimes {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: place.tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return timesOn(place.lat, place.lng, n('year'), n('month'), n('day'), { country: place.country });
}

/** Today's prayers on the arc of the sun, live for Makkah or for wherever the visitor is. */
export function PrayerArc({ t = en.home.demo }: { t?: Dict['home']['demo'] }) {
  const [place, setPlace] = useState<Place>(MAKKAH);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  const { lang } = useI18n();
  const tick = useNow();
  const now = useMemo(() => (tick === null ? null : new Date(tick)), [tick]);

  const times = useMemo(() => (now ? day(place, now) : null), [place, now]);

  const locate = () => {
    if (!('geolocation' in navigator)) return setError(t.noGeo);
    setAsking(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const near = nearestCountry(coords.latitude, coords.longitude);
        setPlace({
          name: near ? fmt(t.near, { city: near.name }) : t.yourLocation,
          lat: coords.latitude,
          lng: coords.longitude,
          country: near?.country,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        });
        setAsking(false);
      },
      () => {
        setAsking(false);
        setError(t.denied);
      },
      { maximumAge: 600_000, timeout: 10_000 },
    );
  };

  // Geometry: the day runs along a semicircle from sunrise (left) to maghrib (right);
  // Fajr and Isha sit just below the horizon on either side.
  const W = 520;
  const H = 270;
  const cx = W / 2;
  const cy = 200;
  const r = 180;
  const point = (t: Date) => {
    if (!times) return { x: cx, y: cy };
    const f = (t.getTime() - times.sunrise.getTime()) / (times.maghrib.getTime() - times.sunrise.getTime());
    const a = Math.PI * (1 - f);
    return { x: cx + r * Math.cos(a), y: cy - r * Math.sin(a) };
  };

  const next = times && now ? SALAH.map((p) => ({ p, t: times[p] })).find((x) => x.t > now) : null;
  const sunUp = times && now && now > times.fajr && now < times.isha;
  const sun = now && sunUp ? point(now) : null;
  const bearing = qibla(place.lat, place.lng);

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label={fmt(t.prayerToday, { place: place.name })}>
        <path d={`M ${cx - r - 30} ${cy} H ${cx + r + 30}`} className="stroke-hairline" strokeWidth="1" />
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" className="stroke-accent" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="2 5" />
        {times &&
          PRAYERS.map((p) => {
            const { x, y } = point(times[p]);
            const isNext = next?.p === p;
            const below = y > cy;
            return (
              <g key={p}>
                <circle cx={x} cy={y} r={isNext ? 6 : 4} className={isNext ? 'fill-accent' : 'fill-page stroke-accent'} strokeWidth="1.2" />
                <text x={x} y={below ? y + 22 : y - 14} textAnchor="middle" className={`text-[13px] ${isNext ? 'fill-ink' : 'fill-ink-2'}`}>
                  {LABELS[p].en}
                </text>
              </g>
            );
          })}
        {sun && (
          <g style={{ transition: 'transform 600ms ease' }}>
            <circle cx={sun.x} cy={sun.y} r="16" className="fill-accent" opacity="0.18" />
            <circle cx={sun.x} cy={sun.y} r="8" className="fill-accent" />
          </g>
        )}
      </svg>

      <div className="mt-4 grid grid-cols-5 gap-1 text-center">
        {SALAH.map((p) => (
          <div key={p} className={`rounded-2xl py-3 ${next?.p === p ? 'bg-accent text-on-accent' : 'text-ink'}`}>
            <p className={`text-[13px] ${next?.p === p ? 'opacity-70' : 'text-ink-2'}`}>{LABELS[p].en}</p>
            <p className="mt-0.5 text-[15px] tabular-nums sm:text-[17px]">{times ? clockIn(times[p], place.tz).replace(/\s?[AP]M/, '') : '—'}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-col items-center gap-3 text-center">
        <p className="text-[17px] text-ink">
          {next && now ? (
            <>
              {fmt(t.nextIn, { prayer: LABELS[next.p].en, time: countdown(next.t.getTime() - now.getTime()) })}
              <span className="text-ink-2">, {place.name}</span>
            </>
          ) : (
            <span className="text-ink-2">{fmt(t.afterIsha, { place: place.name })}</span>
          )}
        </p>
        <p className="text-[14px] text-ink-2">
          {kmToKaaba(place.lat, place.lng) < 15
            ? t.qiblaMakkah
            : fmt(t.qiblaLine, { deg: Math.round(bearing), km: Math.round(kmToKaaba(place.lat, place.lng)).toLocaleString(lang) })}
        </p>
        <button
          type="button"
          onClick={locate}
          disabled={asking}
          className="mt-1 rounded-full border border-hairline px-5 py-2.5 text-[15px] font-medium text-ink transition-colors hover:border-accent disabled:opacity-60">
          {asking ? t.finding : place === MAKKAH ? t.showMine : t.update}
        </button>
        {error && <p className="text-[13px] text-ink-3">{error}</p>}
        <p className="text-[12px] text-ink-3">{t.private}</p>
      </div>
    </div>
  );
}
