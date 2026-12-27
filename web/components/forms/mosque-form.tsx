'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

import { findNearby, submitMosque } from '@/app/form-actions';
import Link from '@/components/link';
import { Checkbox } from '@/components/ui/checkbox';
import { Select } from '@/components/ui/select';
import { COUNTRIES } from '@/lib/forms/countries';
import { KINDS, LIMITS, checkMosque, isLat, isLng, readMosque } from '@/lib/forms/rules';
import type { NearbyMosque } from '@/lib/forms/server';

import { ErrorText, Field, FormError, Honeypot, Sent, SubmitButton, describe, inputClass } from './fields';
import type { Pin } from './mosque-map';
import { PhotoField } from './photo-field';
import { Turnstile } from './turnstile';
import { useSend } from './use-send';

// MapLibre is large and needs the browser: loaded on this page only, after the form.
const MosqueMap = dynamic(() => import('./mosque-map'), {
  ssr: false,
  loading: () => <div className="grid h-[min(60vh,420px)] w-full place-items-center rounded-[20px] border border-hairline bg-surface-2 text-[14px] text-ink-3">Loading the map…</div>,
});

const COUNTRY_OPTIONS = COUNTRIES.map(([value, label]) => ({ value, label }));
const KIND_OPTIONS = KINDS.map((k) => ({ value: k.value, label: k.label }));
type Kind = (typeof KINDS)[number]['value'];

const fixed = (n: number) => String(Math.round(n * 1e6) / 1e6);

export function MosqueForm() {
  const [round, setRound] = useState(0);
  return <MosqueFields key={round} again={() => setRound((r) => r + 1)} />;
}

function MosqueFields({ again }: { again: () => void }) {
  const [kind, setKind] = useState<Kind>('mosque');
  const [pin, setPin] = useState<Pin | null>(null);
  const [latText, setLatText] = useState('');
  const [lngText, setLngText] = useState('');
  const [country, setCountry] = useState('');
  const [countryChosen, setCountryChosen] = useState(false);
  const [nearby, setNearby] = useState<NearbyMosque[]>([]);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState('');
  const [hasPhoto, setHasPhoto] = useState(false);
  const [photoLicence, setPhotoLicence] = useState(false);
  const [sunni, setSunni] = useState(false);
  const [publish, setPublish] = useState(false);
  const { form, onSubmit, pending, errors, error, sent, answer } = useSend(submitMosque, (f) => checkMosque(readMosque(f, hasPhoto)));

  const place = (p: Pin) => {
    setPin(p);
    setLatText(fixed(p.lat));
    setLngText(fixed(p.lng));
  };

  const typed = (lat: string, lng: string) => {
    setLatText(lat);
    setLngText(lng);
    const a = Number(lat);
    const b = Number(lng);
    if (lat.trim() && lng.trim() && isLat(a) && isLng(b)) setPin({ lat: a, lng: b });
  };

  // The app opens this form with its pin (#lat=…&lng=…, after the # so it never reaches our server or
  // its logs), where the reader searched; they can still move it. Read once, after the first paint
  // (the page is prerendered without it).
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const a = Number(params.get('lat'));
      const b = Number(params.get('lng'));
      if (params.get('lat') && params.get('lng') && isLat(a) && isLng(b)) place({ lat: a, lng: b });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Mosques we already have within about 150 m of the pin, once it settles.
  useEffect(() => {
    if (!pin) return;
    let stale = false;
    const t = setTimeout(async () => {
      const found = await findNearby(pin.lat, pin.lng).catch(() => null);
      if (stale || !found) return;
      setNearby(found.mosques);
      if (found.country && !countryChosen) setCountry(found.country);
    }, 450);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [pin, countryChosen]);

  const locate = () => {
    setLocateError('');
    if (!('geolocation' in navigator)) return setLocateError('This browser can’t share its location. Tap the map instead.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        place({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (e) => {
        setLocating(false);
        setLocateError(e.code === e.PERMISSION_DENIED ? 'Location is turned off for this site. Tap the map instead.' : 'Your location couldn’t be found. Tap the map instead.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  if (sent)
    return (
      <Sent again={again}>
        We check each mosque before it appears in the app and on the site. If you gave an email, we may write with a question.
      </Sent>
    );

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="relative space-y-8">
      <Honeypot />

      <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
        <Field id="mosque-name" label="Name" error={errors.name}>
          <input name="name" maxLength={LIMITS.name} autoComplete="off" className={`${inputClass(!!errors.name)} h-12`} {...describe('mosque-name', errors.name)} />
        </Field>
        <div>
          <label htmlFor="mosque-kind" className="mb-1.5 block text-[15px] text-ink">
            It’s a
          </label>
          <Select id="mosque-kind" name="kind" label="It’s a" value={kind} onChange={setKind} options={KIND_OPTIONS} className="h-12 w-full sm:w-48" />
        </div>
      </div>

      <section aria-labelledby="mosque-where" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="mosque-where" className="text-[15px] text-ink">
              Where it is
            </h2>
            <p className="text-[13px] text-ink-3">Tap the map at its entrance, then drag the pin to adjust.</p>
          </div>
          <button
            type="button"
            onClick={locate}
            disabled={locating}
            className="inline-flex items-center gap-2 rounded-full border border-hairline px-4 py-2 text-[14px] font-medium text-ink transition-colors hover:border-accent disabled:opacity-60">
            <svg viewBox="0 0 24 24" className="size-4 text-accent" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="12" cy="12" r="3.5" />
              <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" strokeLinecap="round" />
            </svg>
            {locating ? 'Finding you…' : 'Use my location'}
          </button>
        </div>
        <MosqueMap pin={pin} onPin={place} label="Map: tap to place the pin" />
        {locateError && <p className="text-[14px] text-ink-2">{locateError}</p>}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-[13px] text-ink-3">Latitude</span>
            <input
              name="lat"
              inputMode="decimal"
              autoComplete="off"
              value={latText}
              onChange={(e) => typed(e.target.value, lngText)}
              aria-invalid={errors.location ? true : undefined}
              aria-describedby={errors.location ? 'mosque-location-error' : undefined}
              className={`${inputClass(!!errors.location)} h-10 text-[15px] tabular-nums`}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[13px] text-ink-3">Longitude</span>
            <input
              name="lng"
              inputMode="decimal"
              autoComplete="off"
              value={lngText}
              onChange={(e) => typed(latText, e.target.value)}
              aria-invalid={errors.location ? true : undefined}
              aria-describedby={errors.location ? 'mosque-location-error' : undefined}
              className={`${inputClass(!!errors.location)} h-10 text-[15px] tabular-nums`}
            />
          </label>
        </div>
        <ErrorText id="mosque-location-error" error={errors.location} />

        {nearby.length > 0 && (
          <div role="status" className="rounded-2xl border border-accent/40 bg-wash px-4 py-4">
            <p className="text-[15px] text-ink">Is it one of these?</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">We already list these within about 150 m. If it’s one of them, there’s no need to send it again.</p>
            <ul className="mt-3 space-y-2">
              {nearby.map((m) => (
                <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-3 text-[15px]">
                  <span className="text-ink">
                    {m.name}
                    {m.kind === 'prayer_room' && <span className="ms-2 text-[13px] text-ink-3">Prayer room</span>}
                  </span>
                  <span className="flex items-baseline gap-3 text-[13px] text-ink-3">
                    <span className="tabular-nums">{m.metres} m away</span>
                    <Link rel="nofollow" href={`/report?mosque=${encodeURIComponent(m.id)}`} className="text-ink-2 underline-offset-4 hover:text-accent hover:underline">
                      Something wrong with it?
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div className="grid gap-6 sm:grid-cols-[1fr_auto]">
        <Field id="mosque-address" label="Address" optional error={errors.address}>
          <input name="address" maxLength={LIMITS.address} autoComplete="street-address" className={`${inputClass(!!errors.address)} h-12`} {...describe('mosque-address', errors.address)} />
        </Field>
        <div>
          <label htmlFor="mosque-country" className="mb-1.5 block text-[15px] text-ink">
            Country
          </label>
          <Select
            id="mosque-country"
            name="country"
            label="Country"
            placeholder="Choose the country"
            value={country}
            onChange={(c) => {
              setCountry(c);
              setCountryChosen(true);
            }}
            options={COUNTRY_OPTIONS}
            align="end"
            className="h-12 w-full sm:w-60"
            invalid={!!errors.country}
            describedBy={errors.country ? 'mosque-country-error' : undefined}
          />
          <ErrorText id="mosque-country-error" error={errors.country} />
        </div>
      </div>

      <Field id="mosque-notes" label="Notes" optional error={errors.notes} hint="Anything that helps: the entrance, a women’s area, Jumu‘ah, or when it’s open.">
        <textarea name="notes" rows={4} maxLength={LIMITS.notes} className={`${inputClass(!!errors.notes)} py-3 leading-relaxed`} {...describe('mosque-notes', errors.notes, true)} />
      </Field>

      <div className="space-y-4">
        <PhotoField error={errors.photo} onPhoto={setHasPhoto} />
        {hasPhoto && (
          <div className="space-y-4 rounded-2xl border border-hairline p-4">
            <Field id="mosque-credit" label="Photo by" error={errors.photoCredit} hint="The name to show with the photo: yours, or the photographer’s.">
              <input name="photoCredit" maxLength={LIMITS.credit} autoComplete="name" className={`${inputClass(!!errors.photoCredit)} h-12`} {...describe('mosque-credit', errors.photoCredit, true)} />
            </Field>
            <div>
              <Checkbox
                name="photoLicence"
                checked={photoLicence}
                onChange={setPhotoLicence}
                required
                invalid={!!errors.photoLicence}
                describedBy={errors.photoLicence ? 'mosque-licence-error' : undefined}>
                I took this photo (or may share it), and it may be published under{' '}
                <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
                  CC BY-SA 4.0
                </a>
                , credited to the name above.
              </Checkbox>
              <ErrorText id="mosque-licence-error" error={errors.photoLicence} />
            </div>
          </div>
        )}
      </div>

      <Field id="mosque-email" label="Your email" optional error={errors.email} hint="Only if we may ask you about it. It’s never shown.">
        <input
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={LIMITS.email}
          className={`${inputClass(!!errors.email)} h-12`}
          {...describe('mosque-email', errors.email, true)}
        />
      </Field>

      <div className="space-y-4 border-t border-hairline pt-6">
        <div>
          <Checkbox name="sunni" checked={sunni} onChange={setSunni} required invalid={!!errors.sunni} describedBy={errors.sunni ? 'mosque-sunni-error' : undefined}>
            This is a Sunni mosque or prayer room.
          </Checkbox>
          <ErrorText id="mosque-sunni-error" error={errors.sunni} />
        </div>
        <div>
          <Checkbox name="publish" checked={publish} onChange={setPublish} required invalid={!!errors.publish} describedBy={errors.publish ? 'mosque-publish-error' : undefined}>
            Rattil Quran may publish what I send here, in the app and on the website, after checking it.
          </Checkbox>
          <ErrorText id="mosque-publish-error" error={errors.publish} />
        </div>
      </div>

      <Turnstile answer={answer} action="mosque" />
      <FormError error={error} />
      <SubmitButton pending={pending}>Send the mosque</SubmitButton>
    </form>
  );
}
