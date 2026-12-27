'use client';

import { useSyncExternalStore } from 'react';

import { useI18n } from '@/components/i18n';

type Mode = 'verses' | 'reading' | 'translation' | 'side';
type Size = 'sm' | 'md' | 'lg' | 'xl';

const MODES: { value: Mode; wide?: boolean }[] = [{ value: 'verses' }, { value: 'reading' }, { value: 'translation' }, { value: 'side', wide: true }];
const SIZES: Size[] = ['sm', 'md', 'lg', 'xl'];

const read = (key: 'read' | 'ar') => document.documentElement.dataset[key] ?? (key === 'read' ? 'verses' : 'md');
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-read', 'data-ar'] });
  return () => obs.disconnect();
}
function set(key: 'read' | 'ar', value: string) {
  document.documentElement.dataset[key] = value;
  try {
    localStorage.setItem(`rattil.${key}`, value);
  } catch {}
}

/**
 * How to read: the mode and the Arabic size, remembered in this browser and applied before paint.
 * `modes={false}` keeps only the size, for pages that aren't the Quran (hadith).
 */
export function ReaderSettings({ modes = true }: { modes?: boolean }) {
  const t = useI18n().ui.reader;
  const mode = useSyncExternalStore(subscribe, () => read('read'), () => 'verses') as Mode;
  const size = useSyncExternalStore(subscribe, () => read('ar'), () => 'md') as Size;
  const step = (d: number) => set('ar', SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(size) + d))]);

  return (
    <div className="sticky top-[60px] z-30 -mx-5 border-b border-divider bg-page/85 px-5 py-3 backdrop-blur-md lg:top-20">
      <div className="mx-auto flex max-w-3xl items-center gap-3 side:md:max-w-6xl">
        {modes ? (
          <div role="radiogroup" aria-label={t.mode} className="flex min-w-0 flex-1 gap-1 overflow-x-auto rounded-full border border-hairline p-1 [scrollbar-width:none]">
            {MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={mode === m.value}
                onClick={() => set('read', m.value)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[14px] transition-colors duration-150 ${m.wide ? 'hidden md:block' : ''} ${
                  mode === m.value ? 'bg-accent font-medium text-on-accent' : 'text-ink-2 hover:text-ink'
                }`}>
                {t[m.value]}
              </button>
            ))}
          </div>
        ) : (
          <p className="flex-1 text-[14px] text-ink-3">{t.arabicSize}</p>
        )}
        <div role="group" aria-label={t.arabicSize} className={`flex shrink-0 items-center rounded-full border border-hairline p-1 ${modes && mode === 'translation' ? 'invisible' : ''}`}>
          <button type="button" onClick={() => step(-1)} disabled={size === 'sm'} aria-label={t.smaller} className="flex h-8 items-baseline justify-center gap-0.5 rounded-full px-2.5 pt-1.5 text-[13px] text-ink-2 hover:text-ink disabled:opacity-30">
            <span lang="ar" className="quran leading-none">ا</span>−
          </button>
          <button type="button" onClick={() => step(1)} disabled={size === 'xl'} aria-label={t.larger} className="flex h-8 items-baseline justify-center gap-0.5 rounded-full px-2.5 pt-1 text-[17px] text-ink-2 hover:text-ink disabled:opacity-30">
            <span lang="ar" className="quran leading-none">ا</span>+
          </button>
        </div>
      </div>
    </div>
  );
}
