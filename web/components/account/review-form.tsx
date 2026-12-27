'use client';

import { useActionState } from 'react';

import { reviewPost, type FormState } from '@/app/actions';

/** Publish, or send back with a note saying what to change. */
export function ReviewForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(reviewPost, undefined);
  return (
    <form action={action} className="space-y-4 rounded-[20px] border border-hairline bg-surface p-6">
      <input type="hidden" name="id" value={id} />
      <label className="block">
        <span className="mb-1.5 block text-[14px] text-ink-2">Note to the author (needed to send it back)</span>
        <textarea name="note" rows={3} className="w-full rounded-2xl border border-hairline bg-page px-4 py-3 text-[16px] text-ink focus:border-accent focus:outline-none" />
      </label>
      {state?.error && (
        <p role="alert" className="rounded-2xl bg-wash px-4 py-3 text-[15px] text-ink">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" name="decision" value="publish" disabled={pending} className="rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent disabled:opacity-60">
          Publish
        </button>
        <button type="submit" name="decision" value="return" disabled={pending} className="rounded-full border border-hairline px-5 py-2.5 text-[15px] font-medium text-ink hover:border-accent disabled:opacity-60">
          Send back with note
        </button>
      </div>
    </form>
  );
}
