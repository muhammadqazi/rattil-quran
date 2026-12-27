'use client';

import { useActionState, useState } from 'react';

import { savePost, type FormState } from '@/app/actions';

import { MarkdownPreview } from './markdown-preview';

type Draft = { id?: string; title: string; summary: string; body: string; status?: string; reviewNote?: string | null };

const field = 'w-full rounded-2xl border border-hairline bg-surface px-4 text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none';

/** Write or edit an article in Markdown, preview it, save it, and send it for review. */
export function ArticleEditor({ draft, canSubmit = true }: { draft: Draft; canSubmit?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePost, undefined);
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [body, setBody] = useState(draft.body);

  return (
    <form action={action} className="space-y-5">
      {draft.id && <input type="hidden" name="id" value={draft.id} />}
      {draft.reviewNote && draft.status === 'returned' && (
        <div className="rounded-2xl border border-accent bg-wash px-5 py-4 text-[15px] text-ink">
          <p className="text-ink-2">The reviewer asked for changes:</p>
          <p className="mt-1">{draft.reviewNote}</p>
        </div>
      )}
      <label className="block">
        <span className="mb-1.5 block text-[14px] text-ink-2">Title</span>
        <input name="title" required defaultValue={draft.title} className={`${field} h-12 text-[18px]`} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[14px] text-ink-2">Summary</span>
        <textarea name="summary" rows={2} defaultValue={draft.summary} placeholder="One or two sentences, shown in lists and search results." className={`${field} py-3 text-[16px]`} />
      </label>
      <div>
        <div className="mb-2 flex items-center gap-1" role="tablist">
          {(['write', 'preview'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-full px-4 py-1.5 text-[14px] ${tab === t ? 'bg-surface-2 text-ink' : 'text-ink-2'}`}>
              {t === 'write' ? 'Write' : 'Preview'}
            </button>
          ))}
          <span className="ms-auto text-[13px] text-ink-3">Markdown: ## for headings, **bold**, - lists, &gt; quotes</span>
        </div>
        <textarea
          name="body"
          rows={22}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={`${field} py-4 font-[inherit] text-[17px] leading-relaxed ${tab === 'write' ? '' : 'hidden'}`}
        />
        {tab === 'preview' && (
          <div className="min-h-[300px] rounded-2xl border border-hairline bg-surface px-6 py-5">
            <MarkdownPreview text={body} />
          </div>
        )}
      </div>
      <p className="text-[14px] leading-relaxed text-ink-3">
        Quote the Quran with its reference (Al-Baqarah 2:255), and hadith with the collection and number. Moderators check every reference
        against its source before publishing.
      </p>
      {state?.error && (
        <p role="alert" className="rounded-2xl bg-wash px-4 py-3 text-[15px] text-ink">
          {state.error}
        </p>
      )}
      {state?.ok && <p className="text-[15px] text-accent">{state.ok}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" name="intent" value="save" disabled={pending} className="rounded-full border border-hairline px-5 py-2.5 text-[15px] font-medium text-ink hover:border-accent disabled:opacity-60">
          Save draft
        </button>
        {canSubmit && (
          <button type="submit" name="intent" value="submit" disabled={pending} className="rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent disabled:opacity-60">
            Send for review
          </button>
        )}
      </div>
    </form>
  );
}
