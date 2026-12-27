'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { Icon } from './icon';

/**
 * ⌘K (Ctrl K, or /): jump to any page of this part of the site, or search with what you typed
 * (in the admin: mosques, developers, the activity log). No server round trip: the pages are a list
 * given by the shell, and a search is a link to the page that already searches.
 *
 * `searches` use {q} in the label and the address, filled with what was typed.
 */
export type PaletteItem = { label: string; href: string; group: string; hint?: string; keywords?: string };
export type PaletteSearch = { label: string; href: string; group: string };
export type PaletteText = { title: string; placeholder: string; empty: string; close: string; open: string; shortcut: string };

const OPEN = 'palette:open';

/** Opens the palette from anywhere (the search pill in the sidebar or the top bar). */
export function PaletteButton({ text, className = '', wide = false }: { text: PaletteText; className?: string; wide?: boolean }) {
  return (
    <button type="button" className={`ui-search${wide ? ' wide' : ''} ${className}`} aria-haspopup="dialog" onClick={() => window.dispatchEvent(new Event(OPEN))}>
      <Icon name="search" size={16} />
      <span className="ui-search-text">{text.open}</span>
      <kbd className="ui-kbd" aria-hidden>
        {text.shortcut}
      </kbd>
    </button>
  );
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

export function CommandPalette({ items, searches = [], text }: { items: PaletteItem[]; searches?: PaletteSearch[]; text: PaletteText }) {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<Element | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const id = useId();

  const results = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const pages = items.filter((it) => words.every((w) => norm(`${it.label} ${it.group} ${it.keywords ?? ''}`).includes(w)));
    const typed = q.trim();
    const finds = typed
      ? searches.map((s) => ({ label: s.label.replace('{q}', typed), href: s.href.replace('{q}', encodeURIComponent(typed)), group: s.group }))
      : [];
    return [...pages, ...finds] as PaletteItem[];
  }, [q, items, searches]);

  // ⌘K / Ctrl K anywhere; "/" when not typing in a field. Each opening starts with an empty search.
  useEffect(() => {
    const start = () => {
      setQ('');
      setActive(0);
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable="true"]');
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (ref.current?.open) setOpen(false);
        else start();
      } else if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        start();
      }
    };
    const onOpen = () => start();
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN, onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(OPEN, onOpen);
    };
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      back.current = document.activeElement;
      d.showModal();
      input.current?.focus();
    } else if (!open && d.open) {
      d.close();
      if (back.current instanceof HTMLElement) back.current.focus();
    }
  }, [open]);

  useEffect(() => {
    document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, id]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const onInputKey = (e: React.KeyboardEvent) => {
    const last = results.length - 1;
    if (e.key === 'ArrowDown') setActive((a) => (a >= last ? 0 : a + 1));
    else if (e.key === 'ArrowUp') setActive((a) => (a <= 0 ? last : a - 1));
    else if (e.key === 'Enter' && results[active]) go(results[active].href);
    else return;
    e.preventDefault();
  };

  let lastGroup = '';
  return (
    <dialog
      ref={ref}
      className="ui-dialog ui-palette"
      aria-label={text.title}
      onCancel={(e) => {
        e.preventDefault();
        setOpen(false);
      }}
      onClick={(e) => e.target === ref.current && setOpen(false)}>
      <div className="ui-dialog-box">
        <div className="ui-palette-input">
          <Icon name="search" size={18} />
          <input
            ref={input}
            role="combobox"
            aria-expanded="true"
            aria-controls={`${id}-list`}
            aria-activedescendant={results[active] ? `${id}-${active}` : undefined}
            aria-autocomplete="list"
            aria-label={text.title}
            placeholder={text.placeholder}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={onInputKey}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className="ui-kbd ui-kbd-btn" onClick={() => setOpen(false)} aria-label={text.close}>
            Esc
          </button>
        </div>
        <ul id={`${id}-list`} role="listbox" aria-label={text.title} className="ui-palette-list">
          {results.length === 0 && <li className="ui-palette-empty">{text.empty}</li>}
          {results.map((r, i) => {
            const head = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            return (
              <li key={`${r.href}-${i}`} role="presentation">
                {head && (
                  <span className="ui-palette-group" aria-hidden>
                    {head}
                  </span>
                )}
                <div
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  data-active={i === active || undefined}
                  className="ui-option"
                  onPointerMove={() => setActive(i)}
                  onClick={() => go(r.href)}>
                  <Icon name={r.href.includes('?q=') || r.href.includes('?actor=') ? 'search' : 'next'} size={15} className="text-ink-3 rtl:rotate-180" />
                  <span className="min-w-0 flex-1 truncate">{r.label}</span>
                  {r.hint && <span className="text-[12px] text-ink-3">{r.hint}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </dialog>
  );
}
