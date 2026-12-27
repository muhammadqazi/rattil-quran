'use client';

import { useState } from 'react';

import { submitReport } from '@/app/form-actions';
import { Select } from '@/components/ui/select';
import { LIMITS, TOPICS, checkReport, readReport, type Topic } from '@/lib/forms/rules';

import { ErrorText, Field, FormError, Honeypot, Sent, SubmitButton, describe, inputClass } from './fields';
import { Turnstile } from './turnstile';
import { useSend } from './use-send';

export type ReportContext = { mosque?: { id: string; name: string | null }; page?: string };

export function ReportForm(props: { topic: Topic | ''; context: ReportContext }) {
  const [round, setRound] = useState(0);
  return <ReportFields key={round} {...props} again={() => setRound((r) => r + 1)} />;
}

function ReportFields({ topic: initial, context: start, again }: { topic: Topic | ''; context: ReportContext; again: () => void }) {
  const [topic, setTopic] = useState<Topic | ''>(initial);
  const [context, setContext] = useState(start);
  const { form, onSubmit, pending, errors, error, sent, answer } = useSend(submitReport, (f) => checkReport(readReport(f)));

  if (sent)
    return (
      <Sent again={again}>
        {topic === 'quran'
          ? 'Reports about the Quran text are read first. If you gave an email, we’ll tell you what we found.'
          : 'If you gave an email, we may write to ask a question or say what we changed.'}
      </Sent>
    );

  const about = context.mosque ? (context.mosque.name ?? 'A mosque in our list') : context.page;

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="relative space-y-6">
      <Honeypot />
      {context.mosque && <input type="hidden" name="mosque" value={context.mosque.id} />}
      {context.page && <input type="hidden" name="page" value={context.page} />}

      {about && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-hairline bg-surface px-4 py-3 text-[15px]">
          <span className="text-ink-3">{context.mosque ? 'About the mosque' : 'About the page'}</span>
          <span className="min-w-0 break-all text-ink">{about}</span>
          <button type="button" onClick={() => setContext({})} className="ms-auto text-[14px] text-ink-2 underline-offset-4 hover:text-accent hover:underline">
            It’s about something else
          </button>
        </div>
      )}

      <div>
        <label htmlFor="report-topic" className="mb-1.5 block text-[15px] text-ink">
          What it’s about
        </label>
        <Select
          id="report-topic"
          name="topic"
          label="What it’s about"
          placeholder="Choose one"
          value={topic}
          onChange={setTopic}
          options={TOPICS.map((t) => ({ value: t.value, label: t.label }))}
          className="w-full sm:w-96"
          invalid={!!errors.topic}
          describedBy={errors.topic ? 'report-topic-error' : undefined}
        />
        <ErrorText id="report-topic-error" error={errors.topic} />
        {topic === 'quran' && (
          <p className="mt-2 text-[14px] leading-relaxed text-ink-3">Please give the surah and verse, and what looks wrong. These are checked first.</p>
        )}
      </div>

      <Field id="report-message" label="What’s wrong" error={errors.message} hint="A sentence or two is enough: what you saw, and what it should be." >
        <textarea
          name="message"
          rows={6}
          maxLength={LIMITS.message}
          className={`${inputClass(!!errors.message)} py-3 leading-relaxed`}
          {...describe('report-message', errors.message, true)}
        />
      </Field>

      <Field id="report-email" label="Your email" optional error={errors.email} hint="Only if you’d like to hear back. We use it for this report and nothing else.">
        <input
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={LIMITS.email}
          className={`${inputClass(!!errors.email)} h-12`}
          {...describe('report-email', errors.email, true)}
        />
      </Field>

      <Turnstile answer={answer} action="report" />
      <FormError error={error} />
      <SubmitButton pending={pending}>Send report</SubmitButton>
    </form>
  );
}
