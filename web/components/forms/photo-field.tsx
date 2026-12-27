'use client';

import { useEffect, useRef, useState } from 'react';

import { PHOTO_MAX_BYTES, PHOTO_TYPES } from '@/lib/forms/rules';

import { ErrorText } from './fields';

const ACCEPT = Object.keys(PHOTO_TYPES).join(',');

/** A photo pick: the browser's file input is hidden behind the site's own button, with a preview. */
export function PhotoField({ error, onPhoto }: { error?: string; onPhoto: (has: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const url = useRef<string | null>(null);

  const show = (f: File | null) => {
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = f ? URL.createObjectURL(f) : null;
    setFile(f);
    setPreview(url.current);
  };
  useEffect(() => () => {
    if (url.current) URL.revokeObjectURL(url.current);
  }, []);

  const clear = () => {
    if (input.current) input.current.value = '';
    show(null);
    onPhoto(false);
  };

  const pick = (f: File | undefined) => {
    setProblem('');
    if (!f) return clear();
    if (!(f.type in PHOTO_TYPES)) {
      clear();
      return setProblem('Choose a JPEG, PNG or WebP image.');
    }
    if (f.size > PHOTO_MAX_BYTES) {
      clear();
      return setProblem('That photo is over 8 MB. A smaller copy works just as well.');
    }
    show(f);
    onPhoto(true);
  };

  const shown = problem || error;
  return (
    <div>
      <span id="mosque-photo-label" className="mb-1.5 block text-[15px] text-ink">
        A photo <span className="ms-2 text-[13px] text-ink-3">Optional</span>
      </span>
      <input
        ref={input}
        id="mosque-photo"
        type="file"
        name="photo"
        accept={ACCEPT}
        className="sr-only"
        aria-labelledby="mosque-photo-label"
        aria-describedby={shown ? 'mosque-photo-error' : 'mosque-photo-hint'}
        aria-invalid={shown ? true : undefined}
        onChange={(e) => pick(e.currentTarget.files?.[0])}
      />
      {file && preview ? (
        <div className="flex items-center gap-4 rounded-2xl border border-hairline bg-surface p-3">
          {/* A local preview (blob: URL), so next/image doesn't apply. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="The photo you chose" className="size-20 shrink-0 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] text-ink">{file.name}</p>
            <p className="text-[13px] text-ink-3">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
          </div>
          <div className="flex flex-col gap-1 text-[14px] sm:flex-row sm:gap-3">
            <button type="button" onClick={() => input.current?.click()} className="text-ink-2 hover:text-accent">
              Change
            </button>
            <button type="button" onClick={clear} className="text-ink-2 hover:text-accent">
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          className={`flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed bg-surface px-4 py-6 text-[15px] text-ink-2 transition-colors hover:border-accent hover:text-ink ${
            shown ? 'border-alert' : 'border-hairline'
          }`}>
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <circle cx="9" cy="10" r="1.6" />
            <path d="m21 15-4.5-4.5L8 19" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Choose a photo
        </button>
      )}
      {!shown && (
        <p id="mosque-photo-hint" className="mt-1.5 text-[13px] leading-relaxed text-ink-3">
          Your own photo of the building, as a JPEG, PNG or WebP of up to 8 MB.
        </p>
      )}
      <ErrorText id="mosque-photo-error" error={shown} />
    </div>
  );
}
