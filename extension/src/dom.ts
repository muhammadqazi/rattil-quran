type Child = Node | string | null | false | undefined;

/** An element with its attributes, event handlers (on…) and children. */
export function h<K extends keyof HTMLElementTagNameMap>(tagName: K, attrs: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tagName);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) if (c) el.append(c);
  return el;
}

/** An inline SVG icon from its markup. */
export function icon(svg: string) {
  const span = document.createElement('span');
  span.className = 'icon';
  span.innerHTML = svg;
  return span;
}

/** Surah search: lower case, without diacritics, spaces or punctuation, Latin or Arabic. */
export const searchable = (x: string) => x.toLowerCase().replace(/[ً-ْ]/g, '').replace(/[^a-z0-9؀-ۿ]/g, '');
