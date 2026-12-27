'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

import { findNearbyMosques, searchPlace } from '@/app/nearby-actions';
import Link from '@/components/link';
import { RubElHizb } from '@/components/rub-el-hizb';
import { Select } from '@/components/ui/select';
import { LANGUAGES, type Locale } from '@/lib/i18n/config';
import type { Dict } from '@/lib/i18n/dictionaries/en';
import { fmt } from '@/lib/i18n/fmt';
import { rich } from '@/lib/i18n/rich';
import { DEFAULT_RADIUS, LIST_PAGE, NEARBY_RADII, PLACE_QUERY_MAX, roundPoint, type NearbyMosque, type NearbyResult, type Place, type PlaceResult, type Radius } from '@/lib/nearby';

import type { Point } from './nearby-map';
import styles from './nearby.module.css';

type T = Dict['nearby'];
export type CityOption = { slug: string; name: string; country: string; lat: number; lng: number };

// MapLibre is large and needs the browser: loaded on this page only, and on a phone only when the
// Map view is first opened.
const NearbyMap = dynamic(() => import('./nearby-map'), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-surface-2" />,
});

const CITY_SELECT = 'nearby-city';
const rowId = (i: number) => `nearby-row-${i}`;
const reducedMotion = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** "240 m", "1.4 km", in the reader's numbers and words. Under a kilometre, to the nearest 10 m. */
function distance(m: number, tag: string) {
  const s =
    m < 950
      ? new Intl.NumberFormat(tag, { style: 'unit', unit: 'meter', maximumFractionDigits: 0 }).format(Math.max(10, Math.round(m / 10) * 10))
      : new Intl.NumberFormat(tag, { style: 'unit', unit: 'kilometer', maximumFractionDigits: 1 }).format(m / 1000);
  return s.replace(/\s/g, '\u00a0');
}
/** "3 km", "٣ كم", kept on one line (a no-break space between the number and its unit). */
const km = (metres: number, tag: string) => new Intl.NumberFormat(tag, { style: 'unit', unit: 'kilometer' }).format(metres / 1000).replace(/\s/g, '\u00a0');

/** The city in the URL (?city=makkah), so a city's results can be shared. Never a point. */
function setCityInUrl(slug: string) {
  const url = new URL(window.location.href);
  if (slug) url.searchParams.set('city', slug);
  else url.searchParams.delete('city');
  window.history.replaceState(window.history.state, '', url);
}

type Phase = 'idle' | 'loading' | 'done';

/**
 * Nearby mosques: the visitor's location (asked for only when they tap) or a city, a radius, and
 * the mosques around it, closest first, as a list and on a map. The search is a Server Action, so
 * the point goes in a POST body, rounded to about 11 m here before it leaves the device.
 */
export function NearbyMosques({ t, cities, lang, englishOnly }: { t: T; cities: CityOption[]; lang: Locale; englishOnly: string }) {
  const tag = LANGUAGES[lang].tag;
  const [radius, setRadius] = useState<Radius>(DEFAULT_RADIUS);
  const [city, setCity] = useState('');
  const [point, setPoint] = useState<Point | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [skeleton, setSkeleton] = useState(false);
  const [result, setResult] = useState<NearbyResult | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<'off' | 'failed' | null>(null);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [wide, setWide] = useState(false);
  const [mapWanted, setMapWanted] = useState(true);
  const [active, setActive] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ id: string; n: number } | null>(null);
  // The mosque whose details are open on the map, and whether the map fills the screen.
  const [open, setOpen] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  // How many rows the list shows (the map always shows every result).
  const [shown, setShown] = useState(LIST_PAGE);
  // What the search point is called on the map: your location, a city, a place, or a point you chose.
  const [pointName, setPointName] = useState<string | null>(null);
  // The place search (OpenStreetMap Nominatim, asked by our server when Search is pressed).
  const [query, setQuery] = useState('');
  const [placeBusy, setPlaceBusy] = useState(false);
  const [places, setPlaces] = useState<PlaceResult | null>(null);
  const seq = useRef(0);
  const mapBox = useRef<HTMLDivElement>(null);
  const expand = useRef<HTMLButtonElement>(null);
  const closeFull = useRef<HTMLButtonElement>(null);
  const rtl = LANGUAGES[lang].dir === 'rtl';

  // Two columns with a sticky map from 1024 px; below that, a List | Map switch.
  useEffect(() => {
    const mq = matchMedia('(min-width: 1024px)');
    const update = () => {
      setWide(mq.matches);
      if (mq.matches) setMapWanted(true);
    };
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const run = async (p: Point, r: Radius) => {
    const n = ++seq.current;
    setPoint(p);
    setRadius(r);
    setPhase('loading');
    setSkeleton(false);
    // Skeleton rows only when the answer takes a moment, so a quick one doesn't flash.
    const timer = setTimeout(() => n === seq.current && setSkeleton(true), 300);
    let res: NearbyResult;
    try {
      res = await findNearbyMosques({ lat: p.lat, lng: p.lng, radius: r });
    } catch {
      res = { ok: false, error: 'failed' };
    }
    clearTimeout(timer);
    if (n !== seq.current) return;
    setResult(res);
    setPhase('done');
    setSkeleton(false);
    setActive(null);
    setFocus(null);
    setOpen(null);
    setShown(LIST_PAGE);
  };

  // A shared link with ?city=…: search it straight away.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('city');
    const c = slug ? cities.find((x) => x.slug === slug) : undefined;
    if (!c) return;
    // Cancelled if the effect is torn down first (Strict Mode runs it twice in development).
    let live = true;
    queueMicrotask(() => {
      if (!live) return;
      setCity(c.slug);
      setPointName(c.name);
      void run({ lat: c.lat, lng: c.lng }, DEFAULT_RADIUS);
    });
    return () => {
      live = false;
    };
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chooseCity = (slug: string) => {
    const c = cities.find((x) => x.slug === slug);
    if (!c) return;
    setCity(slug);
    setPointName(c.name);
    setLocError(null);
    setPlaces(null);
    setCityInUrl(slug);
    void run({ lat: c.lat, lng: c.lng }, radius);
  };

  /** A point from the map (a click on an empty spot, or the marker dragged): search there. */
  const pickPoint = (p: Point) => {
    // A click on the map while the place matches are showing only puts them away.
    if (places) return setPlaces(null);
    setCity('');
    setCityInUrl('');
    setLocError(null);
    setPlaces(null);
    setPointName(t.mapPoint);
    void run(roundPoint(p.lat, p.lng), radius);
  };

  const findPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placeBusy) return;
    if (query.trim().length < 2) return setPlaces({ ok: false, error: 'short' });
    setPlaceBusy(true);
    let res: PlaceResult;
    try {
      res = await searchPlace({ query, lang });
    } catch {
      res = { ok: false, error: 'failed' };
    }
    setPlaceBusy(false);
    setPlaces(res);
  };

  const choosePlace = (p: Place) => {
    setCity('');
    setCityInUrl('');
    setLocError(null);
    setPlaces(null);
    setPointName(p.name);
    void run(roundPoint(p.lat, p.lng), radius);
  };

  const locate = () => {
    setLocError(null);
    const refused = (kind: 'off' | 'failed') => {
      setLocating(false);
      setLocError(kind);
      requestAnimationFrame(() => document.getElementById(CITY_SELECT)?.focus());
    };
    if (!('geolocation' in navigator)) return refused('failed');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setCity('');
        setCityInUrl('');
        setPlaces(null);
        setPointName(t.you);
        // Rounded here, so the exact position never leaves the device.
        void run(roundPoint(pos.coords.latitude, pos.coords.longitude), radius);
      },
      (e) => refused(e.code === e.PERMISSION_DENIED ? 'off' : 'failed'),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 },
    );
  };

  const chooseRadius = (r: Radius) => {
    setRadius(r);
    if (point) void run(point, r);
  };

  const showView = (v: 'list' | 'map') => {
    setView(v);
    if (v === 'map') setMapWanted(true);
  };

  /** Show in list (from a mosque's details): leave full screen, bring its row into view and focus it. */
  const showInList = (id: string) => {
    if (!result?.ok) return;
    const i = result.mosques.findIndex((m) => m.id === id);
    if (i < 0) return;
    setFull(false);
    setOpen(null);
    setActive(id);
    setShown((n) => Math.max(n, Math.ceil((i + 1) / LIST_PAGE) * LIST_PAGE));
    if (!wide) setView('list');
    // Two frames: one for full screen to close and the list to be laid out again.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.getElementById(rowId(i));
        el?.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
        el?.focus({ preventScroll: true });
      }),
    );
  };

  /** Show on the map (from the list): pan to the pin and open its details. */
  const showOnMap = (id: string) => {
    setActive(id);
    setOpen(id);
    setFocus({ id, n: Date.now() });
    if (!wide) showView('map');
  };

  const openFull = () => {
    setMapWanted(true);
    setFull(true);
  };
  const leaveFull = () => {
    setFull(false);
    requestAnimationFrame(() => expand.current?.focus());
  };

  // Full screen is a modal: the page behind stays still (as with the site's drawer), focus starts on
  // Close and stays inside the map.
  useEffect(() => {
    if (!full) return;
    document.documentElement.style.overflow = 'hidden';
    closeFull.current?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !mapBox.current) return;
      const all = [...mapBox.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
      if (!all.length) return;
      const first = all[0];
      const last = all[all.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', trap);
    return () => {
      document.removeEventListener('keydown', trap);
      document.documentElement.style.removeProperty('overflow');
    };
  }, [full]);

  // Escape closes the details first (focus goes back to their pin), then full screen.
  useEffect(() => {
    if (!open && !full && !places) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (places) {
        setPlaces(null);
        document.getElementById('nearby-place')?.focus();
      } else if (open) {
        const i = result?.ok ? result.mosques.findIndex((m) => m.id === open) : -1;
        setOpen(null);
        requestAnimationFrame(() => mapBox.current?.querySelector<HTMLElement>(`[data-pin="${i + 1}"]`)?.focus());
      } else leaveFull();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, full, result, places]);

  const mosques = result?.ok ? result.mosques : [];
  const searched = phase !== 'idle';
  // A named place (a city, or one found by the place search) is shown beside the count.
  const placeName = pointName && pointName !== t.you && pointName !== t.mapPoint ? pointName : null;

  const options = cities.map((c) => ({ value: c.slug, label: c.name, hint: c.country }));
  // Where the unit is a long word ("کلو میٹر"), the segments hold the numbers and the unit follows them once.
  const unitName = new Intl.NumberFormat(tag, { style: 'unit', unit: 'kilometer' }).formatToParts(10).find((p) => p.type === 'unit')?.value ?? 'km';
  const unit = { name: unitName, long: unitName.length > 4 };

  return (
    <div>
      {/* Controls: your location or a city, then the radius. A place is searched on the map itself. */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-x-5">
        <div className="flex flex-col gap-2 lg:max-w-[260px]">
          <LocateButton t={t} locating={locating} onClick={locate} />
          <p className="text-[14px] leading-snug text-ink-2">{t.locationNote}</p>
        </div>
        <span className="text-[15px] text-ink-2 lg:pt-3">{t.or}</span>
        <div className="w-full sm:max-w-sm lg:w-64 lg:flex-none">
          <Select id={CITY_SELECT} value={city} options={options} onChange={chooseCity} label={t.city} placeholder={t.city} className="block w-full" />
        </div>
      </div>
      <fieldset className="mt-5 lg:mt-6">
        <legend className="sr-only">{t.radius}</legend>
        {/* Never squeezed: the group keeps its width and moves to its own line when the row is full. */}
        <div className="flex items-center gap-3">
          <span className="hidden text-[15px] text-ink-2 sm:inline" aria-hidden>
            {t.radius}
          </span>
          <div role="radiogroup" aria-label={t.radius} className="inline-grid auto-cols-fr grid-flow-col rounded-full border border-hairline p-1">
            {NEARBY_RADII.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={radius === r}
                aria-label={unit.long ? km(r, tag) : undefined}
                onClick={() => chooseRadius(r)}
                className={`h-11 min-w-[72px] whitespace-nowrap rounded-full px-4 text-[15px] tabular-nums transition-colors ${
                  radius === r ? 'bg-accent text-on-accent' : 'text-ink-2 hover:text-ink'
                }`}>
                {unit.long ? (r / 1000).toLocaleString(tag) : km(r, tag)}
              </button>
            ))}
          </div>
          {unit.long && (
            <span className="whitespace-nowrap text-[15px] text-ink-2" aria-hidden>
              {unit.name}
            </span>
          )}
        </div>
      </fieldset>

      <div aria-live="polite">
        {locError && (
          <p className="mt-5 flex items-start gap-2.5 text-[15px] leading-snug text-ink">
            <svg viewBox="0 0 24 24" className="mt-0.5 size-[18px] shrink-0 text-alert" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7.5v5.5M12 16.5v.01" strokeLinecap="round" />
            </svg>
            {locError === 'off' ? t.locationOff : t.locationFailed}
          </p>
        )}
      </div>

      {/* Phone and tablet: List | Map, once there is something to show. */}
      {searched && !wide && (
        <div role="radiogroup" aria-label={t.view} className="mt-8 flex w-full rounded-full border border-hairline p-1">
          {(['list', 'map'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => showView(v)}
              className={`h-11 flex-1 rounded-full text-[15px] transition-colors ${view === v ? 'bg-accent text-on-accent' : 'text-ink-2 hover:text-ink'}`}>
              {v === 'list' ? t.list : t.map}
            </button>
          ))}
        </div>
      )}

      <div className="mt-8 lg:mt-12 lg:grid lg:grid-cols-12 lg:gap-10">
        <section aria-labelledby="nearby-results" className={`lg:col-span-5 ${!wide && (view === 'map' || !searched) ? 'hidden' : ''}`}>
          <h2 id="nearby-results" className="sr-only">
            {t.results}
          </h2>
          {phase === 'idle' && (
            <div className="hidden lg:block">
              <Start t={t} locating={locating} onLocate={locate} />
            </div>
          )}
          {phase === 'loading' && skeleton && <Skeleton />}
          {phase === 'loading' && !skeleton && result?.ok && <div className="opacity-60">{list()}</div>}
          {phase === 'done' && result && (result.ok ? (mosques.length ? list() : <None t={t} radius={result.radius} tag={tag} onWiden={point ? () => chooseRadius(10000) : null} />) : <Failed t={t} error={result.error} onRetry={point ? () => run(point, radius) : null} />)}
        </section>

        {mapWanted && (
          // One map, two sizes: beside the list (or the phone's Map view), or over the whole page.
          <div
            ref={mapBox}
            role={full ? 'dialog' : undefined}
            aria-modal={full || undefined}
            aria-label={full ? t.mapLabel : undefined}
            className={
              full
                ? 'fixed inset-0 z-[60] bg-page pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]'
                : `lg:col-span-7 ${wide || view === 'map' || !searched ? 'block' : 'hidden'} h-[70vh] overflow-hidden rounded-2xl border border-hairline bg-surface-2 lg:sticky lg:top-20 lg:h-[calc(100vh-96px)]`
            }>
            <div className="relative h-full w-full overflow-hidden">
              <NearbyMap
                point={point}
                radius={radius}
                mosques={mosques}
                active={active}
                open={open}
                focus={focus}
                full={full}
                rtl={rtl}
                onPickPoint={pickPoint}
                onOpen={(id) => {
                  setOpen(id);
                  if (id) setActive(id);
                }}
                controlLabels={{ zoomIn: t.zoomIn, zoomOut: t.zoomOut, credits: t.mapCredits }}
                pinLabel={(m, i) => fmt(t.pin, { n: (i + 1).toLocaleString(tag), name: m.name, distance: distance(m.distance, tag) })}
                renderDetails={(m, i) => <Details m={m} i={i} t={t} tag={tag} onClose={() => setOpen(null)} onShowInList={() => showInList(m.id)} />}
                label={t.mapLabel}
                youLabel={pointName ?? t.you}
              />
              <PlaceSearch
                t={t}
                full={full}
                query={query}
                onQuery={setQuery}
                busy={placeBusy}
                result={places}
                onSubmit={findPlace}
                onChoose={choosePlace}
                onDismiss={() => setPlaces(null)}
              />
              {phase === 'idle' && !places && (
                // Under the search bar, where it is seen without scrolling.
                <p className="pointer-events-none absolute inset-x-4 top-[72px] z-10 flex justify-center">
                  <span className="rounded-full border border-hairline bg-surface-2/90 px-4 py-2.5 text-center text-[14px] leading-snug text-ink-2 shadow-[0_8px_24px_-14px_rgba(0,0,0,0.45)] backdrop-blur-sm">
                    {t.mapHint}
                  </span>
                </p>
              )}
              {full ? (
                <button
                  ref={closeFull}
                  type="button"
                  onClick={leaveFull}
                  aria-label={t.closeMap}
                  className="absolute end-3 top-3 z-20 inline-flex h-11 items-center gap-2 rounded-full bg-ink ps-3.5 pe-4 text-[15px] font-semibold text-page shadow-[0_8px_24px_-10px_rgba(0,0,0,0.5)] transition-opacity hover:opacity-90">
                  <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                  {t.close}
                </button>
              ) : (
                <button
                  ref={expand}
                  type="button"
                  onClick={openFull}
                  aria-label={t.expandMap}
                  title={t.expandMap}
                  className="absolute end-3 top-3 z-20 grid size-11 place-items-center rounded-full border border-hairline bg-surface-2 text-ink shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)] transition-colors hover:text-ink-2">
                  <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
                    <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Missing a mosque? and the data's credit. */}
      <div className="mt-20 border-t border-divider pt-8">
        <p className="flex flex-wrap items-baseline gap-x-4 gap-y-2 text-[18px] text-ink">
          {t.missing}
          <Link href="/mosques/add" className="inline-flex h-11 items-center rounded-full border border-hairline px-5 text-[15px] font-medium text-ink transition-colors hover:border-ink-3">
            {t.addIt}
            {lang !== 'en' && <span className="ms-2 text-[13px] text-ink-2">({englishOnly})</span>}
          </Link>
        </p>
        <p className="mt-6 text-[13px] leading-relaxed text-ink-2">
          {result?.ok && result.attribution.length > 0 && (
            <>
              {rich(t.credit, {
                sources: result.attribution.map((a, i) => (
                  <span key={a.text}>
                    {i > 0 && ', '}
                    {a.url ? (
                      <a href={a.url} {...ext} className="underline-offset-4 hover:text-ink hover:underline">
                        {a.text}
                      </a>
                    ) : (
                      a.text
                    )}
                  </span>
                )),
              })}{' '}
            </>
          )}
          {/* The map's credit lives here (its ⓘ button on the map is folded away), with the place search's. */}
          {rich(t.mapCredit, {
            openfreemap: <CreditLink href="https://openfreemap.org/">OpenFreeMap</CreditLink>,
            openmaptiles: <CreditLink href="https://www.openmaptiles.org/">© OpenMapTiles</CreditLink>,
            osm: <CreditLink href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</CreditLink>,
            nominatim: <CreditLink href="https://nominatim.org/">OpenStreetMap Nominatim</CreditLink>,
          })}
        </p>
      </div>
    </div>
  );

  function list() {
    if (!result?.ok) return null;
    const r = km(result.radius, tag);
    const n = result.mosques.length;
    const count = result.capped ? fmt(t.countCapped, { n: n.toLocaleString(tag), r }) : n === 1 ? fmt(t.countOne, { r }) : fmt(t.count, { n: n.toLocaleString(tag), r });
    return (
      <>
        <p className="text-[15px] text-ink-2" aria-live="polite">
          {count}
          {placeName && (
            <span className="ms-1">
              (<bdi>{placeName}</bdi>)
            </span>
          )}
        </p>
        <ol className="mt-3 border-t border-hairline">
          {result.mosques.slice(0, shown).map((m, i) => (
            <Row key={m.id} m={m} i={i} t={t} tag={tag} active={active === m.id} onActive={setActive} onShow={() => showOnMap(m.id)} />
          ))}
        </ol>
        {n > shown && (
          <button
            type="button"
            onClick={() => {
              // Focus moves to the first new row, so keyboard readers carry on from there.
              const first = shown;
              setShown((v) => v + LIST_PAGE);
              requestAnimationFrame(() => document.getElementById(rowId(first))?.focus());
            }}
            className="mt-6 h-11 w-full rounded-full border border-hairline text-[15px] text-ink transition-colors hover:border-ink-3">
            {fmt(t.showMore, { n: Math.min(LIST_PAGE, n - shown).toLocaleString(tag) })}
          </button>
        )}
      </>
    );
  }
}

function CreditLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} {...ext} className="underline-offset-4 hover:text-ink hover:underline">
      {children}
    </a>
  );
}

/**
 * The place search, floating over the top of the map, with its matches dropping down over it.
 * Nominatim (asked by our server) is only asked when Search is pressed: its policy rules out
 * search-as-you-type.
 */
function PlaceSearch({
  t,
  full,
  query,
  onQuery,
  busy,
  result,
  onSubmit,
  onChoose,
  onDismiss,
}: {
  t: T;
  full: boolean;
  query: string;
  onQuery: (q: string) => void;
  busy: boolean;
  result: PlaceResult | null;
  onSubmit: (e: React.FormEvent) => void;
  onChoose: (p: Place) => void;
  onDismiss: () => void;
}) {
  const message = result && !result.ok ? (result.error === 'short' ? t.placeShort : result.error === 'busy' ? t.placeBusy : result.error === 'unavailable' ? t.placeUnavailable : t.placeFailed) : result?.ok && result.places.length === 0 ? t.placeNone : null;
  return (
    // Clear of the Expand (or the wider Close) button at the other top corner.
    <div className={`absolute start-3 top-3 z-20 max-w-[440px] ${full ? 'w-[calc(100%-148px)]' : 'w-[calc(100%-80px)]'}`}>
      <form role="search" onSubmit={onSubmit} className={`${styles.placeForm} flex h-12 items-center rounded-full border border-hairline bg-surface-2 ps-4 pe-0.5 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.45)]`}>
        <label htmlFor="nearby-place" className="sr-only">
          {t.placeLabel}
        </label>
        <input
          id="nearby-place"
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          maxLength={PLACE_QUERY_MAX}
          placeholder={t.placePlaceholder}
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          className={`${styles.placeInput} h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden`}
        />
        <button
          type="submit"
          disabled={busy}
          aria-busy={busy}
          aria-label={busy ? t.placeSearching : t.placeButton}
          className="grid size-11 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-surface-2 hover:text-ink-2 disabled:cursor-progress">
          {busy ? (
            <svg viewBox="0 0 24 24" className="size-[18px] animate-spin motion-reduce:animate-none" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="size-[19px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="11" cy="11" r="6.5" />
              <path d="m16 16 4.5 4.5" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </form>
      <div aria-live="polite">
        {message && (
          <div className="mt-2 flex items-start gap-2 rounded-2xl border border-hairline bg-surface-2 px-4 py-3 text-[14px] leading-snug text-ink shadow-[0_18px_40px_-20px_rgba(0,0,0,0.5)]">
            <p className="flex-1">{message}</p>
            <button type="button" onClick={onDismiss} aria-label={t.close} className="-my-2 -me-3 grid size-11 shrink-0 place-items-center rounded-full text-ink-2 hover:text-ink">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        )}
        {result?.ok && result.places.length > 0 && (
          <ul aria-label={t.placesFound} className="mt-2 max-h-[min(60vh,360px)] overflow-y-auto rounded-2xl border border-hairline bg-surface-2 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.5)]">
            {result.places.map((p, i) => (
              <li key={`${p.lat},${p.lng},${i}`} className="border-b border-hairline last:border-b-0">
                <button type="button" onClick={() => onChoose(p)} className="block min-h-11 w-full px-4 py-2.5 text-start transition-colors hover:bg-surface-2">
                  <bdi className="block text-[15px] text-ink">{p.name}</bdi>
                  {p.label && <bdi className="block text-[13px] leading-snug text-ink-2">{p.label}</bdi>}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function LocateButton({ t, locating, onClick }: { t: T; locating: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={locating}
      aria-busy={locating}
      className="inline-flex h-12 items-center justify-center gap-2.5 self-start rounded-full bg-ink px-6 text-[16px] font-semibold text-page transition-opacity hover:opacity-90 disabled:cursor-progress disabled:opacity-80">
      {locating ? (
        <svg viewBox="0 0 24 24" className="size-[18px] animate-spin motion-reduce:animate-none" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M12 3a9 9 0 1 0 9 9" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" strokeLinecap="round" />
          <circle cx="12" cy="12" r="7" />
        </svg>
      )}
      {locating ? t.locating : t.useLocation}
    </button>
  );
}

function Start({ t, locating, onLocate }: { t: T; locating: boolean; onLocate: () => void }) {
  return (
    <div className="flex flex-col items-center rounded-[24px] border border-hairline bg-card px-6 py-12 text-center">
      <RubElHizb className="size-12 text-accent" strokeWidth={2} />
      <p className="mt-5 text-[20px] text-ink">{t.startTitle}</p>
      <div className="mt-6">
        <LocateButton t={t} locating={locating} onClick={onLocate} />
      </div>
      <button type="button" onClick={() => document.getElementById(CITY_SELECT)?.focus()} className="mt-4 min-h-11 px-3 text-[15px] text-ink-2 underline-offset-4 hover:text-ink hover:underline">
        {t.startCity}
      </button>
    </div>
  );
}

function Skeleton() {
  return (
    <div aria-hidden>
      <div className="h-5 w-48 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
      <ul className="mt-3 border-t border-hairline">
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="flex gap-4 border-b border-hairline py-5">
            <div className="size-[72px] shrink-0 animate-pulse rounded-xl bg-surface-2 motion-reduce:animate-none" />
            <div className="flex-1 space-y-2.5 pt-1">
              <div className="h-5 w-2/3 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
              <div className="h-4 w-3/5 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function None({ t, radius, tag, onWiden }: { t: T; radius: Radius; tag: string; onWiden: (() => void) | null }) {
  return (
    <div className="rounded-[24px] border border-hairline bg-card px-6 py-10 text-center">
      <RubElHizb className="mx-auto size-10 text-accent/70" strokeWidth={2} />
      <p className="mt-4 text-[19px] text-ink" role="status">
        {fmt(t.none, { r: km(radius, tag) })}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {radius < 10000 && onWiden && (
          <button type="button" onClick={onWiden} className="h-11 rounded-full bg-ink px-5 text-[15px] font-semibold text-page transition-opacity hover:opacity-90">
            {fmt(t.widen, { r: km(10000, tag) })}
          </button>
        )}
        <Link href="/mosques/add" className="inline-flex h-11 items-center rounded-full border border-hairline px-5 text-[15px] font-medium text-ink transition-colors hover:border-ink-3">
          {t.addMissing}
        </Link>
      </div>
    </div>
  );
}

function Failed({ t, error, onRetry }: { t: T; error: 'busy' | 'failed' | 'unavailable'; onRetry: (() => void) | null }) {
  const dev = error === 'unavailable' && process.env.NODE_ENV === 'development';
  return (
    <div className="rounded-[24px] border border-hairline bg-card px-6 py-8" role="alert">
      {dev ? (
        <p className="text-[14px] leading-relaxed text-ink-2">
          <strong className="font-normal text-ink">Development only.</strong> Nearby mosques calls the API Worker through the MOSQUE_API service
          binding with the RATTIL_API_KEY secret, and neither exists in next dev. It works once both Workers are deployed.
        </p>
      ) : (
        <p className="text-[17px] text-ink">{error === 'busy' ? t.busy : error === 'unavailable' ? t.unavailable : t.failed}</p>
      )}
      {error !== 'busy' && onRetry && (
        <button type="button" onClick={onRetry} className="mt-5 h-11 rounded-full border border-hairline px-5 text-[15px] font-medium text-ink transition-colors hover:border-ink-3">
          {t.retry}
        </button>
      )}
    </div>
  );
}

const ext = { target: '_blank', rel: 'noopener noreferrer' } as const;

/** "Photo by <author>, <licence>", each linked to its page, or null when there is no photo. */
function credit(m: NearbyMosque, t: T) {
  const p = m.photo;
  return p
    ? p.author
      ? rich(p.licence ? t.photoBy : t.photoByOnly, {
          author: p.page ? (
            <a href={p.page} {...ext} className="underline underline-offset-2 hover:text-ink">
              <bdi>{p.author}</bdi>
            </a>
          ) : (
            <bdi>{p.author}</bdi>
          ),
          licence: p.licenceUrl ? (
            <a href={p.licenceUrl} {...ext} className="underline underline-offset-2 hover:text-ink">
              {p.licence}
            </a>
          ) : (
            p.licence
          ),
        })
      : p.page
        ? rich(t.photoSource, {
            source: (
              <a href={p.page} {...ext} className="underline underline-offset-2 hover:text-ink">
                {t.photoSourceLink}
              </a>
            ),
          })
        : null
    : null;
}

/** Directions in Google Maps and Apple Maps (top-level links: nothing is fetched from them here). */
function DirectionLinks({ m, t, className }: { m: NearbyMosque; t: T; className: string }) {
  const dest = `${m.lat},${m.lng}`;
  return (
    <>
      <a href={`https://www.google.com/maps/dir/?api=1&destination=${dest}`} {...ext} aria-label={fmt(t.directionsIn, { name: m.name, app: t.googleMaps })} className={className}>
        {t.googleMaps}
      </a>
      <a href={`https://maps.apple.com/?daddr=${dest}`} {...ext} aria-label={fmt(t.directionsIn, { name: m.name, app: t.appleMaps })} className={className}>
        {t.appleMaps}
      </a>
    </>
  );
}

/** A mosque's details in its popup on the map. */
function Details({ m, i, t, tag, onClose, onShowInList }: { m: NearbyMosque; i: number; t: T; tag: string; onClose: () => void; onShowInList: () => void }) {
  const photoCredit = credit(m, t);
  const link = '-my-1 inline-flex min-h-11 items-center underline-offset-4 hover:underline';
  return (
    <div role="group" aria-label={m.name} className="w-[min(280px,calc(100vw-64px))] text-start text-ink">
      {m.photo && (
        // eslint-disable-next-line @next/next/no-img-element -- already sized on our photo host
        <img src={m.photo.url} alt="" width={280} height={120} decoding="async" className="h-[120px] w-full bg-surface-2 object-cover" />
      )}
      <div className="px-4 pb-3 pt-3">
        <div className="flex items-start gap-2.5">
          <span aria-hidden className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent text-[12px] tabular-nums text-on-accent">
            {(i + 1).toLocaleString(tag)}
          </span>
          <h3 className="min-w-0 flex-1 pt-px text-[17px] leading-snug text-ink">
            <bdi>{m.name}</bdi>
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeDetails}
            className="-me-2.5 -mt-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink">
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <p className="mt-1 flex flex-wrap gap-x-3 text-[14px] leading-snug text-ink-2">
          <span>{m.kind === 'prayer_room' ? t.prayerRoom : t.mosque}</span>
          {m.address && (
            <span className="min-w-0 break-words">
              <bdi>{m.address}</bdi>
            </span>
          )}
        </p>
        <p className="mt-1 text-[15px] tabular-nums text-accent">{distance(m.distance, tag)}</p>
        <p className="mt-2 text-[13px] text-ink-2">{t.directions}</p>
        <p className="flex flex-wrap items-center gap-x-4 text-[14px]">
          <DirectionLinks m={m} t={t} className={`${link} text-accent`} />
        </p>
        <p className="flex flex-wrap items-center gap-x-3.5 text-[14px]">
          <button type="button" onClick={onShowInList} className={`${link} text-ink`}>
            {t.showInList}
          </button>
          <Link rel="nofollow" href={`/report?mosque=${encodeURIComponent(m.id)}`} aria-label={fmt(t.reportAbout, { name: m.name })} className={`${link} text-ink-2 hover:text-ink`}>
            {t.report}
          </Link>
        </p>
        {photoCredit && <p className="mt-1.5 text-[12px] leading-snug text-ink-2">{photoCredit}</p>}
      </div>
    </div>
  );
}

function Row({ m, i, t, tag, active, onActive, onShow }: { m: NearbyMosque; i: number; t: T; tag: string; active: boolean; onActive: (id: string | null) => void; onShow: () => void }) {
  const p = m.photo;
  const photoCredit = credit(m, t);

  return (
    <li
      className={`${styles.row} border-b border-hairline py-5`}
      style={{ '--i': i } as React.CSSProperties}
      onMouseEnter={() => onActive(m.id)}
      onMouseLeave={() => onActive(null)}
      onFocus={() => onActive(m.id)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && onActive(null)}>
      <div className="flex gap-4">
        <div className="relative shrink-0">
          {p ? (
            // eslint-disable-next-line @next/next/no-img-element -- a fixed 72 px thumbnail, already sized on our photo host
            <img src={p.url} alt="" width={72} height={72} loading="lazy" decoding="async" className="size-[72px] rounded-xl bg-surface-2 object-cover" />
          ) : (
            <div className="grid size-[72px] place-items-center rounded-xl bg-surface-2">
              <RubElHizb className="size-9 text-accent opacity-40" strokeWidth={2.5} />
            </div>
          )}
          <span
            aria-hidden
            className={`absolute -start-2 -top-2 grid size-6 place-items-center rounded-full text-[12px] tabular-nums transition-colors ${
              active ? 'bg-page text-ink ring-2 ring-ink' : 'bg-accent text-on-accent ring-2 ring-page'
            }`}>
            {(i + 1).toLocaleString(tag)}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-3">
            <h3 className="min-w-0 flex-1 text-[19px] leading-[26px] text-ink">
              <button
                id={rowId(i)}
                type="button"
                onClick={onShow}
                aria-label={fmt(t.showOnMap, { name: m.name })}
                className="text-start transition-colors hover:text-ink">
                {/* Names and addresses are in their own script whatever the page's direction. */}
                <bdi>{m.name}</bdi>
              </button>
            </h3>
            <span className="shrink-0 text-[17px] leading-[26px] tabular-nums text-accent">{distance(m.distance, tag)}</span>
          </div>
          <p className="mt-1 flex flex-wrap gap-x-3 text-[15px] leading-snug text-ink-2">
            <span>{m.kind === 'prayer_room' ? t.prayerRoom : t.mosque}</span>
            {m.address && (
              <span className="min-w-0 break-words">
                <bdi>{m.address}</bdi>
              </span>
            )}
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 text-[15px]">
            <span className="text-ink-2">{t.directions}</span>
            <DirectionLinks m={m} t={t} className="-my-1.5 inline-flex min-h-11 items-center text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink" />
            <Link
              rel="nofollow"
              href={`/report?mosque=${encodeURIComponent(m.id)}`}
              aria-label={fmt(t.reportAbout, { name: m.name })}
              className="-my-1.5 inline-flex min-h-11 items-center text-ink-2 underline-offset-4 hover:text-ink hover:underline">
              {t.report}
            </Link>
          </p>
          {photoCredit && <p className="mt-2 text-[13px] leading-snug text-ink-2">{photoCredit}</p>}
        </div>
      </div>
    </li>
  );
}
