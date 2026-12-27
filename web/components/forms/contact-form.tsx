'use client';

import { useState } from 'react';

import { submitContact } from '@/app/form-actions';
import { Select } from '@/components/ui/select';
import { LIMITS, SUBJECTS, checkContact, readContact, type Subject } from '@/lib/forms/rules';

import { ErrorText, Field, FormError, Honeypot, Sent, SubmitButton, describe, inputClass } from './fields';
import { Turnstile } from './turnstile';
import { useSend } from './use-send';

export function ContactForm({ subject }: { subject: Subject | '' }) {
  const [round, setRound] = useState(0);
  return <ContactFields key={round} subject={subject} again={() => setRound((r) => r + 1)} />;
}

function ContactFields({ subject: initial, again }: { subject: Subject | ''; again: () => void }) {
  const [subject, setSubject] = useState<Subject | ''>(initial);
  const { form, onSubmit, pending, errors, error, sent, answer } = useSend(submitContact, (f) => checkContact(readContact(f)));

  if (sent) return <Sent again={again}>We read every message. If it needs an answer, we’ll write back to the email you gave.</Sent>;

  return (
    <form ref={form} onSubmit={onSubmit} noValidate className="relative space-y-6">
      <Honeypot />
      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="contact-name" label="Your name" error={errors.name}>
          <input name="name" autoComplete="name" maxLength={LIMITS.personName} className={`${inputClass(!!errors.name)} h-12`} {...describe('contact-name', errors.name)} />
        </Field>
        <Field id="contact-email" label="Your email" error={errors.email}>
          <input
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={LIMITS.email}
            className={`${inputClass(!!errors.email)} h-12`}
            {...describe('contact-email', errors.email)}
          />
        </Field>
      </div>

      <div>
        <label htmlFor="contact-subject" className="mb-1.5 block text-[15px] text-ink">
          Subject
        </label>
        <Select
          id="contact-subject"
          name="subject"
          label="Subject"
          placeholder="Choose a subject"
          value={subject}
          onChange={setSubject}
          options={SUBJECTS.map((s) => ({ value: s.value, label: s.label }))}
          className="w-full sm:w-80"
          invalid={!!errors.subject}
          describedBy={errors.subject ? 'contact-subject-error' : undefined}
        />
        <ErrorText id="contact-subject-error" error={errors.subject} />
      </div>

      <Field id="contact-message" label="Message" error={errors.message}>
        <textarea name="message" rows={7} maxLength={LIMITS.message} className={`${inputClass(!!errors.message)} py-3 leading-relaxed`} {...describe('contact-message', errors.message)} />
      </Field>

      <Turnstile answer={answer} action="contact" />
      <FormError error={error} />
      <SubmitButton pending={pending}>Send message</SubmitButton>
    </form>
  );
}
