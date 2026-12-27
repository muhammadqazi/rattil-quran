'use client';

import { useActionState, useState, useTransition } from 'react';

import type { Result } from '@/app/[lang]/admin/actions';
import { approveRequest } from '@/app/[lang]/admin/actions';
import { CopyButton } from '@/components/copy-button';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, type Option } from '@/components/ui/select';
import { KIND_OPTIONS } from '@/lib/admin/input';

type Action = (prev: Result, form: FormData) => Promise<Result>;

/** The outcome of an action, under its form. */
export function Outcome({ state }: { state: Result }) {
  if (state.error) return <Alert tone="warn">{state.error}</Alert>;
  if (state.ok)
    return (
      <Alert tone="done">
        <p>{state.ok}</p>
        {state.link && (
          <div className="adm-link">
            <code dir="ltr">{state.link}</code>
            <CopyButton text={state.link} label="Copy the invitation link" className="btn btn-sm">
              Copy
            </CopyButton>
          </div>
        )}
      </Alert>
    );
  return null;
}

/**
 * A small form for one server action: hidden fields, the inputs given as children, one button.
 * `confirm` adds a tick box that must be ticked first, for changes that are hard to take back.
 * `quiet` draws the button outlined, for a form that sits next to the page's main action.
 */
export function ActionForm({
  action,
  hidden,
  submit,
  busy = 'Saving…',
  danger = false,
  quiet = false,
  confirm,
  className = '',
  children,
}: {
  action: Action;
  hidden: Record<string, string>;
  submit: string;
  busy?: string;
  danger?: boolean;
  quiet?: boolean;
  confirm?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const [state, run, pending] = useActionState(action, {});
  const [sure, setSure] = useState(!confirm);
  return (
    <form action={run} className={`adm-form ${className}`}>
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      {confirm && (
        <Checkbox checked={sure} onChange={setSure}>
          {confirm}
        </Checkbox>
      )}
      <div>
        <button type="submit" className={buttonClass(danger ? 'danger' : quiet ? undefined : 'primary', 'sm')} disabled={pending || !sure}>
          {pending ? busy : submit}
        </button>
      </div>
      <Outcome state={state} />
    </form>
  );
}

/** A labelled field. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="adm-field">
      <span className="adm-label">{label}</span>
      {children}
      {hint && <span className="adm-hint">{hint}</span>}
    </label>
  );
}

/**
 * A labelled menu (the site's own Select). Not inside a <label>: a click on an option would also
 * reach the button through the label and open the menu again.
 */
export function SelectField<T extends string>({
  label,
  name,
  value,
  options,
  hint,
  className = '',
}: {
  label: string;
  name: string;
  value: T;
  options: Option<T>[];
  hint?: string;
  className?: string;
}) {
  return (
    <div className={`adm-field ${className}`}>
      <span className="adm-label" aria-hidden>
        {label}
      </span>
      <Select label={label} name={name} value={value} options={options} className="w-full" />
      {hint && <span className="adm-hint">{hint}</span>}
    </div>
  );
}

const MAX_SIDE = 1000;
const MAX_BYTES = 700 * 1024;

/** The sender's photo, shrunk to at most 1000 px as WebP (JPEG where the browser can't write WebP). */
async function shrink(src: string): Promise<File> {
  const res = await fetch(src, { cache: 'no-store' });
  if (!res.ok) throw new Error('photo');
  const bitmap = await createImageBitmap(await res.blob());
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.82, 0.72, 0.6, 0.5]) {
    for (const type of ['image/webp', 'image/jpeg']) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
      // Safari may hand back a PNG when asked for WebP; only take what was asked for.
      if (blob && blob.type === type && blob.size <= MAX_BYTES) return new File([blob], type === 'image/webp' ? 'photo.webp' : 'photo.jpg', { type });
    }
  }
  throw new Error('photo');
}

export type ApproveSub = {
  id: string;
  name: string;
  kind: string;
  lat: number;
  lng: number;
  address: string | null;
  country: string | null;
  photo: boolean;
  photo_credit: string | null;
};

/** Accept a request, with the name and place as they will be shown (staff may correct them). */
export function ApproveForm({ sub, canOverride, flagged }: { sub: ApproveSub; canOverride: boolean; flagged: boolean }) {
  const [state, run] = useActionState(approveRequest, {});
  const [pending, start] = useTransition();
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [usePhoto, setUsePhoto] = useState(true);
  const [override, setOverride] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setPhotoError(null);
    if (sub.photo && usePhoto) {
      setPreparing(true);
      try {
        fd.set('photo', await shrink(`/api/admin/upload/${sub.id}`));
      } catch {
        setPreparing(false);
        setPhotoError('The photo couldn’t be prepared. Untick “Publish the photo” to accept without it.');
        return;
      }
      setPreparing(false);
    }
    start(() => run(fd));
  };

  return (
    <form onSubmit={submit} className="adm-form">
      <input type="hidden" name="id" value={sub.id} />
      <div className="adm-fields">
        <Field label="Name">
          <input className="text-input" name="name" defaultValue={sub.name} maxLength={120} required />
        </Field>
        <SelectField label="Kind" name="kind" value={sub.kind} options={KIND_OPTIONS} />
        <Field label="Address">
          <input className="text-input" name="address" defaultValue={sub.address ?? ''} maxLength={200} />
        </Field>
        <Field label="Country" hint="Two letters, like PK">
          <input className="text-input" name="country" defaultValue={sub.country ?? ''} maxLength={2} />
        </Field>
        <Field label="Latitude">
          <input className="text-input" name="lat" defaultValue={String(sub.lat)} inputMode="decimal" required />
        </Field>
        <Field label="Longitude">
          <input className="text-input" name="lng" defaultValue={String(sub.lng)} inputMode="decimal" required />
        </Field>
        {sub.photo && (
          <Field label="Photo credit" hint="Shown under the photo, with CC BY-SA 4.0">
            <input className="text-input" name="photo_credit" defaultValue={sub.photo_credit ?? ''} maxLength={80} />
          </Field>
        )}
        <Field label="Note for the team (optional)">
          <input className="text-input" name="note" maxLength={500} />
        </Field>
      </div>
      {sub.photo && (
        <Checkbox checked={usePhoto} onChange={setUsePhoto} name="use_photo">
          Publish the photo (only if it shows this mosque and nothing private)
        </Checkbox>
      )}
      {canOverride && flagged && (
        <Checkbox checked={override} onChange={setOverride} name="override">
          Accept anyway: I checked the warnings above
        </Checkbox>
      )}
      <div>
        <button type="submit" className={buttonClass('primary', 'sm')} disabled={pending || preparing}>
          {preparing ? 'Preparing the photo…' : pending ? 'Accepting…' : 'Accept and add to the map'}
        </button>
      </div>
      {photoError ? <Outcome state={{ error: photoError }} /> : <Outcome state={state} />}
    </form>
  );
}
