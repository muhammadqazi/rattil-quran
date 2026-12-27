'use client';

import { useId, useRef, useState } from 'react';

import { CopyButton } from './copy-button';
import { useLang, useUi } from './use-lang';

export type CodeTab = { id: string; label: string; code: string; html: string };

/** A dark panel with one tab per language (or per response), arrow keys to move between tabs. */
export function CodeTabs({ title, tabs }: { title: string; tabs: CodeTab[] }) {
  const [current, setCurrent] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const base = useId();
  const tab = tabs[current];
  const t = useUi();
  const lang = useLang();
  // The tabs run right to left on Arabic pages, so the arrow keys follow them.
  const [fwd, back] = lang === 'ar' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];

  const onKey = (e: React.KeyboardEvent) => {
    const last = tabs.length - 1;
    let next = current;
    if (e.key === fwd) next = current === last ? 0 : current + 1;
    else if (e.key === back) next = current === 0 ? last : current - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    else return;
    e.preventDefault();
    setCurrent(next);
    refs.current[next]?.focus();
  };

  return (
    <div className="code">
      <div className="code-head">
        <span className="t">{title}</span>
        {tabs.length === 1 && (
          <span className="tabs" aria-hidden>
            <span className="tab-one">{tab.label}</span>
          </span>
        )}
        {tabs.length > 1 && (
          <div className="tabs" role="tablist" aria-label={title} onKeyDown={onKey}>
            {tabs.map((t, i) => (
              <button
                key={t.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${t.id}`}
                aria-controls={`${base}-panel`}
                aria-selected={i === current}
                tabIndex={i === current ? 0 : -1}
                onClick={() => setCurrent(i)}>
                {t.label}
              </button>
            ))}
          </div>
        )}
        <CopyButton text={tab.code} label={t.copy.named(`${lang === 'en' ? title.toLowerCase() : title} (${tab.label})`)} />
      </div>
      <pre dir="ltr" id={`${base}-panel`} role={tabs.length > 1 ? 'tabpanel' : undefined} aria-labelledby={tabs.length > 1 ? `${base}-tab-${tab.id}` : undefined} tabIndex={0}>
        <code dangerouslySetInnerHTML={{ __html: tab.html }} />
      </pre>
    </div>
  );
}
