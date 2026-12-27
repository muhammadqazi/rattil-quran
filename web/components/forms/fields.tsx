'use client';

import { useEffect, useRef } from 'react';

import Link from '@/components/link';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/button';
import { HONEYPOT } from '@/lib/forms/rules';

export const inputClass = (invalid?: boolean) =>
  `w-full rounded-2xl border bg-card px-4 text-[16px] text-ink placeholder:text-ink-3 transition-colors focus:border-accent focus:outline-none ${
    invalid ? 'border-alert' : 'border-hairline'
  }`;

/** A field's label, an optional hint and its error, tied to the control by id. */
export function Field({
  id,
  label,
  hint,
  error,
  optional,
  children,
}: {
  id: string;
  label: string;
  hint?: React.ReactNode;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] text-ink">
        {label}
        {optional && <span className="ms-2 text-[13px] text-ink-3">Optional</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] leading-relaxed text-ink-3">
          {hint}
        </p>
      )}
      <ErrorText id={`${id}-error`} error={error} />
    </div>
  );
}

export function ErrorText({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} className="mt-1.5 flex gap-1.5 text-[14px] leading-snug text-alert">
      <svg viewBox="0 0 24 24" className="mt-0.5 size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5.5M12 16.5v.01" strokeLinecap="round" />
      </svg>
      {error}
    </p>
  );
}

/** aria props for a control inside <Field>. */
export const describe = (id: string, error?: string, hint?: boolean) => ({
  id,
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
});

/** A field people never see; a bot that fills every input fills this one too. */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
      <label>
        Leave this empty
        <input type="text" name={HONEYPOT} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}

/** The form-wide message: a problem sending, or the dev-only notice. */
export function FormError({ error }: { error?: string }) {
  if (!error) return null;
  return <Alert tone="error">{error}</Alert>;
}

export function SubmitButton({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={buttonClass('primary', 'lg', 'w-full sm:w-auto sm:min-w-48')}>
      {pending ? 'Sending…' : children}
    </button>
  );
}

/** After sending: a calm thank-you in place of the form. */
export function Sent({ children, again }: { children: React.ReactNode; again: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Below the sticky header, not under it.
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="status" className="rounded-[24px] border border-hairline bg-card px-6 py-10 text-center outline-none sm:px-10">
      <p lang="ar" dir="rtl" className="font-naskh text-[28px] leading-snug text-accent">
        جزاكم الله خيرًا
      </p>
      <p className="mt-3 text-[20px] text-ink">JazakAllahu khayran — we’ll review it.</p>
      <div className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-ink-2">{children}</div>
      <div className="mt-6 flex flex-wrap justify-center gap-3 text-[15px]">
        <button type="button" onClick={again} className={buttonClass('secondary')}>
          Send another
        </button>
        <Link href="/" className={buttonClass('ghost')}>
          Back to the home page
        </Link>
      </div>
    </div>
  );
}

/** A notice shown only in next dev when the bindings are missing. */
export function DevNotice({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p className="mb-8 rounded-2xl border border-dashed border-accent px-4 py-3 text-[14px] leading-relaxed text-ink-2">
      <strong className="font-normal text-ink">Development only.</strong> This form needs the Cloudflare bindings (MOSQUES_DB and the
      tables in d1/forms.sql). Run <code>npx wrangler d1 execute rattil-mosques --local --file d1/forms.sql</code> and restart next dev.
    </p>
  );
}

/** Focus the first field with a mistake after a send that came back with errors. */
export function focusFirstError(form: HTMLFormElement | null) {
  requestAnimationFrame(() => form?.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid]')?.focus());
}
