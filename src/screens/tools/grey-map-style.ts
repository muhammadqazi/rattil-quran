import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';

/**
 * The map in greys, like the design (and the website): every colour in the style's paint becomes
 * the grey of the same lightness, so the pins are the only marks that stand out. Tiles, sources and
 * credits stay exactly as the style sets them; only colours change.
 */
const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

/** The grey for a CSS colour string, or null if the string isn't a colour. */
function grey(value: string): string | null {
  const v = value.trim().toLowerCase();
  let rgb: [number, number, number] | null = null;
  let alpha = 1;
  let m: RegExpMatchArray | null;
  if ((m = v.match(/^#([0-9a-f]{3,8})$/))) {
    let hex = m[1];
    if (hex.length === 3 || hex.length === 4) hex = [...hex].map((c) => c + c).join('');
    if (hex.length !== 6 && hex.length !== 8) return null;
    rgb = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
    if (hex.length === 8) alpha = parseInt(hex.slice(6, 8), 16) / 255;
  } else if ((m = v.match(/^rgba?\(([^)]+)\)$/))) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
    if (p.length < 3) return null;
    rgb = [p[0], p[1], p[2]];
    if (p.length > 3) alpha = p[3];
  } else if ((m = v.match(/^hsla?\(([^)]+)\)$/))) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map((x) => parseFloat(x));
    if (p.length < 3) return null;
    rgb = hslToRgb(p[0], p[1] / 100, p[2] / 100);
    if (p.length > 3) alpha = p[3];
  } else return null;
  const l = clamp(0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]);
  return alpha < 1 ? `rgba(${l},${l},${l},${alpha})` : `rgb(${l},${l},${l})`;
}

/** Every colour string inside a paint value (a plain value or an expression), turned grey. */
function walk(value: unknown): unknown {
  if (typeof value === 'string') return grey(value) ?? value;
  if (Array.isArray(value)) return value.map(walk);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)]));
  return value;
}

function greyStyle(style: StyleSpecification): StyleSpecification {
  return {
    ...style,
    layers: style.layers.map((layer) => ('paint' in layer && layer.paint ? ({ ...layer, paint: walk(layer.paint) } as typeof layer) : layer)),
  };
}

const cache = new Map<string, StyleSpecification>();

/**
 * The style at `url` turned grey. Null while it loads (so the map never flashes its own colours);
 * if it can't be fetched within a few seconds, the URL itself, so the map still shows.
 */
export function useGreyMapStyle(url: string): string | StyleSpecification | null {
  // What the last fetch gave, keyed by its URL (so a switch to the other style shows nothing until it loads).
  const [result, setResult] = useState<{ url: string; style: string | StyleSpecification } | null>(null);
  useEffect(() => {
    if (cache.has(url)) return;
    let live = true;
    const fallback = setTimeout(() => {
      if (live) setResult((r) => (r?.url === url ? r : { url, style: url }));
    }, 3000);
    fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<StyleSpecification>) : Promise.reject(new Error(String(r.status)))))
      .then((json) => {
        const out = greyStyle(json);
        cache.set(url, out);
        if (live) setResult({ url, style: out });
      })
      .catch(() => {
        if (live) setResult({ url, style: url });
      });
    return () => {
      live = false;
      clearTimeout(fallback);
    };
  }, [url]);
  return cache.get(url) ?? (result?.url === url ? result.style : null);
}
