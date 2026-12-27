'use client';

import { startTransition, useActionState, useEffect, useRef, useState } from 'react';

import type { Errors, FormResult } from '@/lib/forms/rules';

import { focusFirstError } from './fields';

type Action = (state: FormResult | undefined, form: FormData) => Promise<FormResult>;

/**
 * Sends a form through a Server Action. The same rules as the server run first, so a mistake shows
 * next to its field at once; the action is called by hand (not <form action>) so React doesn't clear
 * the fields when the server sends something back to fix.
 */
export function useSend(action: Action, check: (form: FormData) => Errors) {
  const [state, dispatch, pending] = useActionState<FormResult | undefined, FormData>(action, undefined);
  const [local, setLocal] = useState<Errors>({});
  const [tries, setTries] = useState(0);
  const form = useRef<HTMLFormElement>(null);

  // After the errors are on screen (the browser's check, or the server's), focus the first one.
  useEffect(() => {
    if (tries || (state && !state.ok)) focusFirstError(form.current);
  }, [tries, state]);

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const errors = check(data);
    setLocal(errors);
    if (Object.keys(errors).length) {
      setTries((n) => n + 1);
      return;
    }
    startTransition(() => dispatch(data));
  };

  const server = state && !state.ok ? state : null;
  const errors: Errors = Object.keys(local).length ? local : (server?.errors ?? {});
  return { form, onSubmit, pending, errors, error: server?.error, sent: state?.ok === true, answer: state };
}
