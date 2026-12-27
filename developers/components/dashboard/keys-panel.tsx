'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';

import { createKeyAction, revokeKeyAction, type CreateState } from '@/app/[lang]/dashboard/actions';
import { CopyButton } from '@/components/copy-button';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { useToast } from '@/components/ui/toast';
import { useLang, useUi } from '@/components/use-lang';
import type { KeyRow } from '@/lib/api-keys';
import { MAX_ACTIVE_KEYS, MAX_KEYS_PER_DAY, MAX_NAME_LENGTH } from '@/lib/keys';

import { formatDate, formatDay } from './format';

/** Shown once, straight after creating a key: the only time the full key exists outside the caller's hands. */
function NewKey({ state, onDone }: { state: Extract<CreateState, { status: 'created' }>; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const t = useUi().keys;
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} tabIndex={-1} className="newkey" role="region" aria-label={t.newKeyLabel(state.name)}>
      <p className="text-[15px] leading-5 font-semibold">
        {t.yourNew} {state.name}
      </p>
      <div className="newkey-field">
        <code dir="ltr" aria-label={t.apiKey} tabIndex={0}>
          {state.key}
        </code>
        <CopyButton text={state.key} className="btn btn-sm">
          {t.copyKey}
        </CopyButton>
      </div>
      <p className="text-[14px] leading-[21px]">
        <strong className="font-semibold">{t.onlyOnce}</strong> <span className="text-ink-2">{t.onlyOnceMore}</span>
      </p>
      <Button className="self-start" onClick={onDone}>
        {t.saved}
      </Button>
    </div>
  );
}

function CreateKey({ blocked }: { blocked: Blocked }) {
  const t = useUi().keys;
  const [state, action, pending] = useActionState<CreateState, FormData>(createKeyAction, { status: 'idle' });
  const [shown, setShown] = useState<CreateState>(state);
  const form = useRef<HTMLFormElement>(null);
  const [prev, setPrev] = useState(state);
  if (prev !== state) {
    setPrev(state);
    setShown(state);
  }

  useEffect(() => {
    if (state.status === 'created') form.current?.reset();
  }, [state]);

  const error =
    shown.status === 'error'
      ? shown.reason === 'limit'
        ? t.errors.limit(MAX_ACTIVE_KEYS)
        : shown.reason === 'daily'
          ? t.errors.daily(MAX_KEYS_PER_DAY)
          : t.errors[shown.reason]
      : null;

  return (
    <>
      {shown.status === 'created' && <NewKey state={shown} onDone={() => setShown({ status: 'idle' })} />}
      {blocked ? (
        <p className="px-5 py-[18px] text-[14px] leading-[21px] text-ink-2">
          {blocked === 'limit' ? t.atLimit : blocked === 'daily' ? t.atDaily(MAX_KEYS_PER_DAY) : t.errors[blocked]}
        </p>
      ) : (
        <form ref={form} action={action} className="flex flex-col gap-2 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="ui-field flex-1">
              <label htmlFor="key-name" className="ui-label">
                {t.newKey}
              </label>
              <input
                id="key-name"
                name="name"
                type="text"
                required
                maxLength={MAX_NAME_LENGTH}
                autoComplete="off"
                placeholder={t.placeholder}
                aria-describedby={error ? 'key-name-hint key-name-error' : 'key-name-hint'}
                aria-invalid={error ? true : undefined}
                disabled={pending}
                className="text-input input-lg"
              />
            </div>
            <Button type="submit" variant="primary" icon="plus" className="h-12 shrink-0" disabled={pending}>
              {pending ? t.creating : t.create}
            </Button>
          </div>
          <p id="key-name-hint" className="ui-hint">
            {t.hint}
          </p>
          {error && (
            <p id="key-name-error" className="ui-error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </>
  );
}

function KeyItem({ k, fresh }: { k: KeyRow; fresh: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const revoked = k.revokedAt !== null;
  const lang = useLang();
  const t = useUi().keys;
  const toast = useToast();

  const revoke = () =>
    start(async () => {
      const { ok } = await revokeKeyAction(k.id);
      setFailed(!ok);
      setConfirming(false);
      if (ok) toast(t.revokedToast(k.name));
    });

  return (
    <li className="keyrow" data-revoked={revoked || undefined}>
      <span className="app-tile" aria-hidden>
        <Icon name="key" size={14} />
      </span>
      <span className="keyrow-name">
        <b>
          {k.name}
          {fresh && !revoked && <span className="ui-chip ui-chip-solid ms-2 align-[2px]">{t.fresh}</span>}
        </b>
        <span>
          {t.created(formatDate(lang, k.createdAt))} ·{' '}
          {revoked ? t.revokedOn(formatDate(lang, k.revokedAt!)) : k.lastUsedOn ? t.lastUsed(formatDay(lang, k.lastUsedOn)) : t.notUsed}
        </span>
        {failed && (
          <span role="alert" className="text-ink!">
            {t.failed}
          </span>
        )}
      </span>
      <code dir="ltr" className="keyrow-prefix hide-xs">
        {k.prefix}…
      </code>
      <span className="keyrow-end">
        {revoked ? (
          <span>{t.revoked}</span>
        ) : (
          <Button size="sm" aria-label={t.revokeLabel(k.name)} onClick={() => setConfirming(true)}>
            {t.revoke}
          </Button>
        )}
      </span>
      <ConfirmDialog
        open={confirming}
        title={t.revokeLabel(k.name)}
        confirmLabel={t.revokeKey}
        cancelLabel={t.keep}
        busyLabel={t.revoking}
        pending={pending}
        onConfirm={revoke}
        onCancel={() => setConfirming(false)}>
        <p>
          {t.revokeConfirm[0]}
          <strong className="font-semibold text-ink">{k.name}</strong>
          {t.revokeConfirm[1]}
        </p>
      </ConfirmDialog>
    </li>
  );
}

/** Why a new key can't be made right now, if it can't. */
export type Blocked = 'banned' | 'suspended' | 'limit' | 'daily' | null;

/** The keys box: the new-key form (or why there can't be one), then one row per key. */
export function KeysPanel({ keys, blocked, fresh = null }: { keys: KeyRow[]; blocked: Blocked; /** A key made in the last few minutes, marked New. */ fresh?: string | null }) {
  const t = useUi().keys;
  return (
    <div className="box">
      <CreateKey blocked={blocked} />
      {keys.length > 0 ? (
        <ul aria-label={t.list}>
          {keys.map((k) => (
            <KeyItem key={k.id} k={k} fresh={k.id === fresh} />
          ))}
        </ul>
      ) : (
        <div className="border-t border-divider p-5">
          <Alert tone="info" live={false}>
            {t.none}
          </Alert>
        </div>
      )}
    </div>
  );
}
