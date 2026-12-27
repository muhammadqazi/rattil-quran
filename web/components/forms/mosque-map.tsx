'use client';

import { useEffect, useRef } from 'react';

import { OPENFREEMAP, maplibregl } from '@/components/map/maplibre';

/** OpenFreeMap's detailed style: streets and buildings help place a pin exactly. */
const STYLE = `${OPENFREEMAP}/liberty`;

export type Pin = { lat: number; lng: number };

/**
 * The map on Add a mosque: tap or click to drop the pin, drag it to adjust. Loaded only on that
 * page (next/dynamic), so MapLibre isn't in any other page's bundle.
 */
export default function MosqueMap({ pin, onPin, label }: { pin: Pin | null; onPin: (p: Pin) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const marker = useRef<maplibregl.Marker | null>(null);
  const report = useRef(onPin);
  const first = useRef(pin);

  useEffect(() => {
    report.current = onPin;
  });

  useEffect(() => {
    if (!box.current) return;
    const start = first.current;
    const m = new maplibregl.Map({
      container: box.current,
      style: STYLE,
      center: start ? [start.lng, start.lat] : [25, 24],
      zoom: start ? 16 : 1.4,
      attributionControl: { compact: false },
      cooperativeGestures: true,
      dragRotate: false,
      pitchWithRotate: false,
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.touchZoomRotate.disableRotation();
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#000000';
    const mk = new maplibregl.Marker({ color: accent, draggable: true });
    mk.on('dragend', () => {
      const p = mk.getLngLat();
      report.current({ lat: p.lat, lng: p.lng });
    });
    if (start) mk.setLngLat([start.lng, start.lat]).addTo(m);
    m.on('click', (e) => {
      mk.setLngLat(e.lngLat).addTo(m);
      report.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      // Zoom in towards the pin, so the next adjustment is a fine one.
      if (m.getZoom() < 14) m.easeTo({ center: e.lngLat, zoom: Math.min(16, m.getZoom() + 5) });
    });
    map.current = m;
    marker.current = mk;
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  // A pin set outside the map (Use my location, or typed coordinates): move the marker there.
  useEffect(() => {
    const m = map.current;
    const mk = marker.current;
    if (!m || !mk || !pin) return;
    const at = mk.getLngLat?.();
    if (at && Math.abs(at.lat - pin.lat) < 1e-7 && Math.abs(at.lng - pin.lng) < 1e-7 && mk.getElement().isConnected) return;
    mk.setLngLat([pin.lng, pin.lat]).addTo(m);
    if (!m.getBounds().contains([pin.lng, pin.lat]) || m.getZoom() < 14) m.flyTo({ center: [pin.lng, pin.lat], zoom: 16, essential: true });
  }, [pin]);

  return <div ref={box} role="region" aria-label={label} className="h-[min(60vh,420px)] w-full overflow-hidden rounded-[20px] border border-hairline bg-surface-2" />;
}
