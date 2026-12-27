'use client';

import { useEffect, useRef, useState } from 'react';

import { useI18n } from '@/components/i18n';
import { SeekBar } from '@/components/ui/seek-bar';
import { Select } from '@/components/ui/select';
import { fmt as fill } from '@/lib/i18n/fmt';

type Reciter = { id: string; name: string; server: string };

const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');

/** Plays a whole surah (mp3quran.net), with a choice of reciter and a seekable bar. */
export function SurahPlayer({ surah, name, reciters }: { surah: number; name: string; reciters: readonly Reciter[] }) {
  const t = useI18n().ui.player;
  const audio = useRef<HTMLAudioElement>(null);
  const [reciter, setReciter] = useState(reciters[0]);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState({ at: 0, total: 0 });
  const src = `${reciter.server}/${String(surah).padStart(3, '0')}.mp3`;

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    const on = () => setPlaying(true);
    const off = () => setPlaying(false);
    const tick = () => setTime({ at: el.currentTime, total: el.duration });
    el.addEventListener('play', on);
    el.addEventListener('pause', off);
    el.addEventListener('ended', off);
    el.addEventListener('timeupdate', tick);
    el.addEventListener('loadedmetadata', tick);
    return () => {
      el.removeEventListener('play', on);
      el.removeEventListener('pause', off);
      el.removeEventListener('ended', off);
      el.removeEventListener('timeupdate', tick);
      el.removeEventListener('loadedmetadata', tick);
    };
  }, []);

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => setPlaying(false));
    else el.pause();
  };

  const choose = (id: string) => {
    const r = reciters.find((x) => x.id === id);
    if (!r) return;
    const resume = playing;
    setReciter(r);
    setTime({ at: 0, total: 0 });
    queueMicrotask(() => {
      if (resume) audio.current?.play().catch(() => setPlaying(false));
    });
  };

  return (
    <div className="flex flex-col gap-4 rounded-[24px] border border-hairline bg-card p-4 sm:flex-row sm:items-center sm:gap-5 sm:p-5">
      <audio ref={audio} src={src} preload="none" />
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={fill(playing ? t.pause : t.play, { name })}
          className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-on-accent transition-transform duration-150 active:scale-[0.96]">
          {playing ? (
            <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
              <rect x="6" y="5" width="4" height="14" rx="1" />
              <rect x="14" y="5" width="4" height="14" rx="1" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="ms-0.5 size-5" fill="currentColor" aria-hidden>
              <path d="M7 4.8v14.4c0 .8.9 1.3 1.6.8l11-7.2c.6-.4.6-1.2 0-1.6l-11-7.2C7.9 3.5 7 4 7 4.8Z" />
            </svg>
          )}
        </button>
        {/* Time, track and length on one line, so all three sit on the play button's centre line. */}
        <div dir="ltr" className="flex min-w-0 flex-1 items-center gap-3 text-[13px] tabular-nums text-ink-2">
          <span className="shrink-0">{fmt(time.at)}</span>
          <div className="min-w-0 flex-1">
            <SeekBar
              value={time.at}
              max={Number.isFinite(time.total) ? time.total : 0}
              onSeek={(v) => {
                if (audio.current) audio.current.currentTime = v;
                setTime((t) => ({ ...t, at: v }));
              }}
              label={t.position}
            />
          </div>
          <span className="shrink-0">{time.total ? fmt(time.total) : '–:––'}</span>
        </div>
      </div>
      <Select
        label={t.reciter}
        value={reciter.id}
        options={reciters.map((r) => ({ value: r.id, label: r.name }))}
        onChange={choose}
        align="end"
        className="sm:w-64"
      />
    </div>
  );
}
