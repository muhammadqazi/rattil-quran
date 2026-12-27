'use client';

import type { ComponentProps } from 'react';

import { Field, describe, inputClass } from '@/components/forms/fields';

/**
 * A text field with its label, hint and error, tied together for screen readers. Built on the forms'
 * Field, so every form on the site looks and reads the same.
 */
export function TextField({ id, label, hint, error, optional, className = '', ...rest }: ComponentProps<'input'> & { id: string; label: string; hint?: string; error?: string; optional?: boolean }) {
  return (
    <Field id={id} label={label} hint={hint} error={error} optional={optional}>
      <input {...describe(id, error, !!hint)} className={`${inputClass(!!error)} h-12 ${className}`} {...rest} />
    </Field>
  );
}

export function TextArea({ id, label, hint, error, optional, className = '', ...rest }: ComponentProps<'textarea'> & { id: string; label: string; hint?: string; error?: string; optional?: boolean }) {
  return (
    <Field id={id} label={label} hint={hint} error={error} optional={optional}>
      <textarea {...describe(id, error, !!hint)} className={`${inputClass(!!error)} min-h-32 py-3 leading-relaxed ${className}`} {...rest} />
    </Field>
  );
}
