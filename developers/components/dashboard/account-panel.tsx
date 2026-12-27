'use client';

import { useState, useTransition } from 'react';

import { deleteAccountAction, signOutAction } from '@/app/[lang]/dashboard/actions';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Panel } from '@/components/ui/panel';
import { useLang, useUi } from '@/components/use-lang';

export function AccountPanel({ name, email, image }: { name: string; email: string; image: string | null }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const lang = useLang();
  const t = useUi().account;
  const dash = useUi().dash;

  return (
    <div className="stack max-w-[640px]">
      <Panel title={dash.signedIn}>
        <div className="flex items-center gap-4">
          <span className="avatar size-12! text-[17px]" aria-hidden>
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element -- a small avatar from Google or GitHub
              <img src={image} alt="" width={48} height={48} referrerPolicy="no-referrer" />
            ) : (
              name.slice(0, 1).toUpperCase() || '·'
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[16px] font-semibold">{name}</p>
            <p className="truncate text-[14px] text-ink-2">{email}</p>
          </div>
        </div>
        <form action={signOutAction.bind(null, lang)} className="mt-5">
          <Button type="submit" icon="out">
            {t.signOut}
          </Button>
        </form>
      </Panel>
      <Panel title={t.delete}>
        <p className="text-[14px] leading-[21px] text-ink-2">{t.confirmText}</p>
        <Button variant="danger" className="mt-4" onClick={() => setConfirming(true)}>
          {t.delete}
        </Button>
      </Panel>
      <ConfirmDialog
        open={confirming}
        title={t.confirmTitle}
        confirmLabel={t.deleteAll}
        cancelLabel={t.keep}
        busyLabel={t.deleting}
        pending={pending}
        onConfirm={() => start(() => deleteAccountAction(lang))}
        onCancel={() => setConfirming(false)}>
        <p>{t.confirmText}</p>
      </ConfirmDialog>
    </div>
  );
}
