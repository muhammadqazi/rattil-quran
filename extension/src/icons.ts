// The app's line icons (src/components/icon.tsx): a 24-unit grid, 1.8 strokes with round ends; play, pause
// and stop are solid. And the logo, رتّل in Marhey Bold (src/constants/logo.ts, through src/data/logo.json).
import logo from './data/logo.json';

const PATHS = {
  menu: 'M5 9h14M5 15h9',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M15 6l-6 6 6 6',
  forward: 'M9 6l6 6-6 6',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-3.5-3.5',
  bookmark: 'M6 4h12v16l-6-4-6 4z',
  book: 'M4 5h6a2 2 0 012 2v12a2 2 0 00-2-2H4zM20 5h-6a2 2 0 00-2 2v12a2 2 0 012-2h6z',
  share: 'M12 4v11M8 8l4-4 4 4M5 13v6h14v-6',
  play: 'M7 5l12 7-12 7z',
  pause: 'M8 5h3v14H8zM13 5h3v14h-3z',
  stop: 'M7 7h10v10H7z',
  clock: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z',
  check: 'M5 12l5 5 9-10',
  bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4',
  belloff: 'M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 21h4M4 4l16 16',
  pin: 'M12 21s-6-5.5-6-11a6 6 0 0112 0c0 5.5-6 11-6 11zM12 8a2 2 0 100 4 2 2 0 000-4z',
  locate: 'M12 3v3M12 18v3M3 12h3M18 12h3M12 8a4 4 0 100 8 4 4 0 000-8z',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  type: 'M5 7V5h14v2M12 5v14M9 19h6',
  copy: 'M8 8h11v11H8zM5 16V5h11',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  sliders: 'M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4',
} as const;

export type IconName = keyof typeof PATHS;

const SOLID = new Set<IconName>(['play', 'pause', 'stop']);
/** Icons that point along the reading direction, turned round for Arabic and Urdu. */
const DIRECTIONAL = new Set<IconName>(['back', 'forward', 'menu']);

/** An icon as a span holding its SVG. `filled` draws an outline icon solid (a saved bookmark). `fixed` keeps
 *  a directional icon pointing the same way in every language (the page turns of an Arabic book). */
export function ic(name: IconName, size = 20, opts: { filled?: boolean; fixed?: boolean } = {}) {
  const solid = opts.filled || SOLID.has(name);
  const span = document.createElement('span');
  span.className = `icon${DIRECTIONAL.has(name) && !opts.fixed ? ' dir' : ''}`;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${solid ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${PATHS[name]}"/></svg>`;
  return span;
}

/** The logo at a height, in the text colour. */
export function logoMark(height: number, label: string) {
  const span = document.createElement('span');
  span.className = 'logo';
  span.setAttribute('role', 'img');
  span.setAttribute('aria-label', label);
  const width = Math.round((height * logo.width) / logo.height);
  span.innerHTML = `<svg width="${width}" height="${height}" viewBox="0 0 ${logo.width} ${logo.height}" fill="currentColor" stroke="currentColor" stroke-width="9" stroke-linejoin="round" aria-hidden="true">${logo.paths.map((d) => `<path d="${d}"/>`).join('')}</svg>`;
  return span;
}
