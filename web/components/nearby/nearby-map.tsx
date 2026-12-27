'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { greyStyle } from '@/components/map/grey-style';
import { OPENFREEMAP, maplibregl } from '@/components/map/maplibre';
import type { NearbyMosque } from '@/lib/nearby';

import styles from './nearby.module.css';

/**
 * OpenFreeMap's quiet styles, so the pins are what you see: positron by day, dark at night, both turned
 * to greys (components/map/grey-style.ts) like the app's map.
 */
const styleFor = (theme: string | undefined) => `${OPENFREEMAP}/${theme === 'dark' ? 'dark' : 'positron'}`;
const theme = () => document.documentElement.dataset.theme;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Point = { lat: number; lng: number };

/** A circle of `radius` metres around a point, as a GeoJSON ring (flat-earth steps are fine at 10 km). */
function circle(p: Point, radius: number): GeoJSON.Feature<GeoJSON.Polygon> {
  const dLat = radius / 111_320;
  const dLng = radius / (111_320 * Math.max(0.01, Math.cos((p.lat * Math.PI) / 180)));
  const ring: [number, number][] = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * 2 * Math.PI;
    ring.push([p.lng + dLng * Math.sin(a), p.lat + dLat * Math.cos(a)]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

function bounds(p: Point, radius: number): [[number, number], [number, number]] {
  const dLat = radius / 111_320;
  const dLng = radius / (111_320 * Math.max(0.01, Math.cos((p.lat * Math.PI) / 180)));
  return [
    [p.lng - dLng, p.lat - dLat],
    [p.lng + dLng, p.lat + dLat],
  ];
}

/** A raised pin (its row is hovered or focused, or its details are open) sits above its neighbours. */
function raise(el: HTMLElement, on: boolean) {
  el.dataset.active = on ? 'true' : 'false';
  el.style.zIndex = on ? '2' : '';
}

/** The popup's distance above its pin, and the room it keeps from the map's edges (the corner buttons are at the top). */
const OFFSET = 20;
const PAD = { top: 76, bottom: 24, left: 12, right: 12 };

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/** The mosques as GeoJSON points for the clustered source, numbered as in the list. */
const asPoints = (mosques: NearbyMosque[]): GeoJSON.FeatureCollection<GeoJSON.Point> => ({
  type: 'FeatureCollection',
  features: mosques.map((m, i) => ({ type: 'Feature', properties: { id: m.id, n: i + 1 }, geometry: { type: 'Point', coordinates: [m.lng, m.lat] } })),
});

/**
 * A numbered pin: a real button, so it can be reached with Tab and opened with Enter or Space. The
 * inner span scales, since MapLibre positions the outer element with a transform.
 */
function pinElement(n: number, label: string, onOpen: (keyboard: boolean) => void): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  // The page finds a pin by its number (to give it focus back when its details close).
  el.dataset.pin = String(n);
  el.className = styles.pin;
  el.setAttribute('aria-label', label);
  const dot = document.createElement('span');
  dot.setAttribute('aria-hidden', 'true');
  dot.textContent = String(n);
  el.appendChild(dot);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    // detail 0: Enter or Space, not a pointer.
    onOpen(e.detail === 0);
  });
  return el;
}

/**
 * The map beside the results (Nearby mosques): a numbered pin for each mosque, the point searched
 * and the search circle; a pin opens the mosque's details in a popup. The list is the complete way
 * to use the page; the map is a picture of it. Loaded with next/dynamic, so MapLibre is only in this
 * page's bundle. The page can show it full screen (`full`): the same map, its box made larger.
 */
export default function NearbyMap({
  point,
  radius,
  mosques,
  active,
  open,
  focus,
  full,
  rtl,
  onOpen,
  onPickPoint,
  controlLabels,
  pinLabel,
  renderDetails,
  label,
  youLabel,
}: {
  point: Point | null;
  radius: number;
  mosques: NearbyMosque[];
  /** The mosque whose row is hovered or focused: its pin is raised. */
  active: string | null;
  /** The mosque whose details are open in a popup (one at a time). */
  open: string | null;
  /** A mosque to move the map to (Show on the map), with a counter so the same one can be asked again. */
  focus: { id: string; n: number } | null;
  full: boolean;
  /** Right to left: the zoom buttons go to the left, leaving the start corner to the page's own button. */
  rtl: boolean;
  onOpen: (id: string | null) => void;
  /** An empty spot on the map was clicked, or the search marker dragged: search there. */
  onPickPoint: (p: Point) => void;
  /** The map's own buttons, in the page's language. */
  controlLabels: { zoomIn: string; zoomOut: string; credits: string };
  pinLabel: (m: NearbyMosque, i: number) => string;
  /** The popup's contents, rendered by React into the popup's box. */
  renderDetails: (m: NearbyMosque, i: number) => ReactNode;
  label: string;
  youLabel: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const pins = useRef(new Map<string, { marker: maplibregl.Marker; el: HTMLElement; on: boolean }>());
  const you = useRef<maplibregl.Marker | null>(null);
  const area = useRef<GeoJSON.Feature | GeoJSON.FeatureCollection>(EMPTY);
  const popup = useRef<maplibregl.Popup | null>(null);
  const closing = useRef(false);
  // Opened from the keyboard: focus moves into the popup (a mouse click leaves it where it was).
  const byKeyboard = useRef(false);
  const report = useRef(onOpen);
  const pickPoint = useRef(onPickPoint);
  const openNow = useRef(open);
  const points = useRef<GeoJSON.FeatureCollection>(EMPTY);
  const list = useRef(mosques);
  const labelOf = useRef(pinLabel);
  // The box the popup shows; React renders the details into it through a portal.
  const [details] = useState(() => document.createElement('div'));

  useEffect(() => {
    report.current = onOpen;
    pickPoint.current = onPickPoint;
    openNow.current = open;
    labelOf.current = pinLabel;
  });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const m = new maplibregl.Map({
      container: el,
      center: [30, 25],
      zoom: 1.3,
      // The credit is a small folded ⓘ button (added below); the page's credit line under the list says it in full.
      attributionControl: false,
      locale: {
        'NavigationControl.ZoomIn': controlLabels.zoomIn,
        'NavigationControl.ZoomOut': controlLabels.zoomOut,
        'AttributionControl.ToggleAttribution': controlLabels.credits,
      },
      cooperativeGestures: true,
      dragRotate: false,
      pitchWithRotate: false,
    });
    // The top is the place search's and the Expand button's: zoom at the bottom end, the credit at the bottom start.
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), rtl ? 'bottom-left' : 'bottom-right');
    const credit = new maplibregl.AttributionControl({ compact: true });
    m.addControl(credit, rtl ? 'bottom-right' : 'bottom-left');
    // MapLibre opens a compact credit on wide maps; it starts folded here, and opens when tapped.
    const fold = () => {
      const el = m.getContainer().querySelector('.maplibregl-ctrl-attrib');
      el?.classList.remove('maplibregl-compact-show');
      el?.removeAttribute('open');
    };
    m.once('load', fold);
    m.once('idle', fold);
    m.touchZoomRotate.disableRotation();
    m.setStyle(styleFor(theme()), { diff: false, transformStyle: greyStyle });

    // A new style (the theme changed) drops our layers; markers are HTML and stay.
    m.on('style.load', () => {
      const css = getComputedStyle(document.documentElement);
      const accent = css.getPropertyValue('--accent').trim() || '#000000';
      const surface = css.getPropertyValue('--surface').trim() || '#ffffff';
      if (!m.getSource('area')) m.addSource('area', { type: 'geojson', data: area.current });
      m.addLayer({ id: 'area-fill', type: 'fill', source: 'area', paint: { 'fill-color': accent, 'fill-opacity': 0.1 } });
      m.addLayer({ id: 'area-line', type: 'line', source: 'area', paint: { 'line-color': accent, 'line-width': 1, 'line-dasharray': [3, 3] } });
      // Up to 300 mosques: close ones gather into a circle with their count until zoomed in. Single
      // mosques are the numbered HTML pins (syncPins), which can be focused and opened.
      if (!m.getSource('mosques'))
        m.addSource('mosques', { type: 'geojson', data: points.current, cluster: true, clusterRadius: 44, clusterMaxZoom: 14 });
      m.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'mosques',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': surface,
          'circle-opacity': 0.92,
          'circle-stroke-color': accent,
          'circle-stroke-width': 1.5,
          'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 50, 25],
        },
      });
      m.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'mosques',
        filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-allow-overlap': true },
        paint: { 'text-color': accent },
      });
    });

    // A cluster opens up: zoom to where it splits.
    m.on('click', 'clusters', async (e) => {
      const f = e.features?.[0];
      const src = m.getSource('mosques') as maplibregl.GeoJSONSource | undefined;
      if (!f || !src) return;
      const zoom = await src.getClusterExpansionZoom(f.properties.cluster_id as number);
      m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom, duration: reducedMotion() ? 0 : 400 });
    });
    m.on('mouseenter', 'clusters', () => (m.getCanvas().style.cursor = 'pointer'));
    m.on('mouseleave', 'clusters', () => (m.getCanvas().style.cursor = ''));

    // An empty spot: search there (not a pin, a cluster, the popup, or a click that only closes the popup).
    m.on('click', (e) => {
      const target = e.originalEvent.target as Element | null;
      if (target?.closest('.maplibregl-marker, .maplibregl-popup')) return;
      if (openNow.current) return;
      if (m.getLayer('clusters') && m.queryRenderedFeatures(e.point, { layers: ['clusters'] }).length) return;
      const at = e.lngLat.wrap();
      pickPoint.current({ lat: at.lat, lng: at.lng });
    });

    // The single (unclustered) mosques in view get their numbered pins; clustered ones don't.
    m.on('render', () => {
      if (!m.getSource('mosques') || !m.isSourceLoaded('mosques')) return;
      syncPins();
    });

    // diff: false, so the new style fires style.load and our layers come back (a diffed swap drops them silently).
    const observer = new MutationObserver(() => m.setStyle(styleFor(theme()), { diff: false, transformStyle: greyStyle }));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    // The map may start hidden (the phone's List view), go full screen, or change size with the page.
    const resize = new ResizeObserver(() => m.resize());
    resize.observe(el);

    const p = new maplibregl.Popup({
      className: styles.popup,
      closeButton: false,
      maxWidth: 'none',
      offset: OFFSET,
      // Always above its pin: MapLibre's automatic anchor flips a tall popup below the pin and off the
      // map's edge, so instead the map moves to make room (fit, below).
      anchor: 'bottom',
      padding: PAD,
      focusAfterOpen: false,
    }).setDOMContent(details);
    p.on('close', () => {
      // Closed by the map (a click elsewhere), not by us: tell the page.
      if (!closing.current) report.current(null);
    });
    popup.current = p;

    map.current = m;
    const all = pins.current;

    function syncPins() {
      const shown = new Set<string>();
      for (const f of m.querySourceFeatures('mosques')) {
        if (f.properties?.cluster) continue;
        const id = f.properties?.id as string | undefined;
        if (id) shown.add(id);
      }
      for (const [id, pin] of all) {
        if (!shown.has(id) && pin.on) {
          pin.marker.remove();
          pin.on = false;
        }
      }
      for (const id of shown) {
        let pin = all.get(id);
        if (!pin) {
          const i = list.current.findIndex((x) => x.id === id);
          const mosque = list.current[i];
          if (!mosque) continue;
          const el = pinElement(i + 1, labelOf.current(mosque, i), (keyboard) => {
            byKeyboard.current = keyboard;
            report.current(mosque.id);
          });
          raise(el, mosque.id === openNow.current);
          pin = { marker: new maplibregl.Marker({ element: el }).setLngLat([mosque.lng, mosque.lat]), el, on: false };
          all.set(id, pin);
        }
        if (!pin.on) {
          pin.marker.addTo(m);
          pin.on = true;
        }
      }
    }
    return () => {
      observer.disconnect();
      resize.disconnect();
      closing.current = true;
      p.remove();
      m.remove();
      map.current = null;
      popup.current = null;
      all.clear();
      you.current = null;
    };
    // rtl is the page's direction, fixed for the page's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // In full screen the map takes one-finger drags and plain scrolling; on the page they scroll the page.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (full) m.cooperativeGestures.disable();
    else m.cooperativeGestures.enable();
  }, [full]);

  // The point and circle, and the view fitted to the circle, on each search.
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    area.current = point ? circle(point, radius) : EMPTY;
    (m.getSource('area') as maplibregl.GeoJSONSource | undefined)?.setData(area.current);
    you.current?.remove();
    you.current = null;
    if (!point) return;
    const el = document.createElement('div');
    el.className = styles.you;
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', youLabel);
    // Drag it to search somewhere else.
    const mk = new maplibregl.Marker({ element: el, draggable: true }).setLngLat([point.lng, point.lat]).addTo(m);
    mk.on('dragend', () => {
      const at = mk.getLngLat().wrap();
      pickPoint.current({ lat: at.lat, lng: at.lng });
    });
    you.current = mk;
    m.fitBounds(bounds(point, radius), { padding: 28, animate: !reducedMotion(), duration: 500 });
  }, [point, radius, youLabel]);

  // New results: new points for the clustered source; pins are made again as they come into view.
  useEffect(() => {
    const m = map.current;
    list.current = mosques;
    points.current = mosques.length ? asPoints(mosques) : EMPTY;
    for (const { marker } of pins.current.values()) marker.remove();
    pins.current.clear();
    if (!m) return;
    (m.getSource('mosques') as maplibregl.GeoJSONSource | undefined)?.setData(points.current);
    m.triggerRepaint();
  }, [mosques]);

  useEffect(() => {
    for (const [id, { el }] of pins.current) raise(el, id === active || id === open);
  }, [active, open, mosques]);

  // Show on the map (from the list): zoom in on the pin (its popup is then fitted, below).
  useEffect(() => {
    const m = map.current;
    const hit = focus && mosques.find((x) => x.id === focus.id);
    if (!m || !hit) return;
    m.easeTo({ center: [hit.lng, hit.lat], zoom: Math.max(m.getZoom(), 15), duration: reducedMotion() ? 0 : 400 });
  }, [focus, mosques]);

  // The popup follows `open`: shown at its pin, or taken away.
  useEffect(() => {
    const m = map.current;
    const p = popup.current;
    if (!m || !p) return;
    const hit = open ? mosques.find((x) => x.id === open) : undefined;
    if (!hit) {
      if (p.isOpen()) {
        closing.current = true;
        p.remove();
        closing.current = false;
      }
      return;
    }
    p.setLngLat([hit.lng, hit.lat]);
    if (!p.isOpen()) p.addTo(m);
    if (byKeyboard.current) {
      byKeyboard.current = false;
      p.getElement()?.querySelector<HTMLElement>('button, a[href]')?.focus();
    }

    // Never cut off by the map's edge: no taller than the map allows (it scrolls inside), and the
    // map moves so the whole popup sits above its pin, clear of the corner buttons.
    const fit = () => {
      const content = p.getElement()?.querySelector<HTMLElement>('.maplibregl-popup-content');
      if (!content || !p.isOpen()) return;
      const c = m.getContainer();
      const H = c.clientHeight;
      const W = c.clientWidth;
      content.style.maxHeight = `${Math.max(160, H - PAD.top - PAD.bottom - OFFSET - 16)}px`;
      const at = m.project([hit.lng, hit.lat]);
      const h = content.offsetHeight;
      const w = content.offsetWidth;
      let dy = Math.min(0, at.y - OFFSET - h - PAD.top - 8);
      // Keep the pin itself on the map.
      dy = Math.max(dy, at.y - (H - PAD.bottom));
      let dx = 0;
      if (at.x - w / 2 < PAD.left) dx = at.x - w / 2 - PAD.left;
      else if (at.x + w / 2 > W - PAD.right) dx = at.x + w / 2 - (W - PAD.right);
      if (dx || dy) m.panBy([dx, dy], { duration: reducedMotion() ? 0 : 300 });
    };
    // Now, and again once the map settles (after Show on the map's zoom, or a resize).
    const frame = requestAnimationFrame(fit);
    m.once('idle', fit);
    return () => {
      cancelAnimationFrame(frame);
      m.off('idle', fit);
    };
  }, [open, mosques]);


  const index = open ? mosques.findIndex((x) => x.id === open) : -1;
  return (
    <>
      <div ref={box} role="region" aria-label={label} className={`${styles.map} h-full w-full`} />
      {index >= 0 && createPortal(renderDetails(mosques[index], index), details)}
    </>
  );
}

