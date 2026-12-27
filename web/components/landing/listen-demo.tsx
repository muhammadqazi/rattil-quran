'use client';

import type { Dict } from '@/lib/i18n/dictionaries/en';

import { useEffect, useRef, useState } from 'react';

type Reciter = { id: string; name: string; server: string };

/** Hear Al-Fatihah from a few of the app's reciters (full-surah audio from mp3quran.net). */
export function ListenDemo({ reciters, t }: { reciters: readonly Reciter[]; t: Dict['home']['demo'] }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [current, setCurrent] = useState(reciters[0].id);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const reciter = reciters.find((r) => r.id === current) ?? reciters[0];

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    const tick = () => setProgress(el.duration ? el.currentTime / el.duration : 0);
    const stop = () => setPlaying(false);
    el.addEventListener('timeupdate', tick);
    el.addEventListener('ended', stop);
    el.addEventListener('pause', stop);
    el.addEventListener('play', () => setPlaying(true));
    return () => {
      el.removeEventListener('timeupdate', tick);
      el.removeEventListener('ended', stop);
      el.removeEventListener('pause', stop);
    };
  }, []);

  const choose = (id: string) => {
    const el = audio.current;
    const r = reciters.find((x) => x.id === id);
    if (!el || !r) return;
    setCurrent(id);
    setProgress(0);
    el.src = `${r.server}/001.mp3`;
    el.play().catch(() => setPlaying(false));
  };

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (!el.src) el.src = `${reciter.server}/001.mp3`;
    if (el.paused) el.play().catch(() => setPlaying(false));
    else el.pause();
  };

  return (
    <div className="w-full max-w-[520px]">
      <audio ref={audio} preload="none" />
      <div className="flex items-center gap-5 rounded-[20px] border border-hairline bg-card p-5">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? t.pause : t.play}
          className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition-transform duration-150 active:scale-[0.96]">
          {playing ? (
            <svg viewBox="0 0 24 24" className="size-6" fill="currentColor" aria-hidden>
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="ms-1 size-6" fill="currentColor" aria-hidden>
              <path d="M7 4.8v14.4c0 .8.9 1.3 1.6.8l11-7.2c.6-.4.6-1.2 0-1.6l-11-7.2C7.9 3.5 7 4 7 4.8Z" />
            </svg>
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] text-ink">Al-Fatihah</p>
          <p className="truncate text-[14px] text-ink-2">{reciter.name}</p>
          <div dir="ltr" className="mt-3 h-[3px] overflow-hidden rounded-full bg-hairline" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} aria-label={t.playback}>
            <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${progress})` }} />
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t.reciter}>
        {reciters.map((r) => (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={r.id === current}
            onClick={() => choose(r.id)}
            className={`rounded-full border px-4 py-2 text-[14px] transition-colors ${
              r.id === current ? 'border-accent bg-accent text-on-accent' : 'border-hairline text-ink-2 hover:text-ink'
            }`}>
            {r.name}
          </button>
        ))}
      </div>
    </div>
  );
}
