import Link from 'next/link';

import { decideChange } from '@/app/[lang]/admin/actions';
import { ActionForm, Field } from '@/components/admin/forms';
import { listChanges } from '@/lib/admin/data';
import { ago, pretty, when } from '@/lib/admin/format';
import { requireStaff } from '@/lib/admin/staff';
import { PageHead } from '@/components/ui/panel';
import { EmptyState } from '@/components/ui/states';
import { LinkTabs } from '@/components/ui/tabs';

const TABS = ['pending', 'approved', 'rejected', 'withdrawn'] as const;

/** Managers' asks to hide, show or edit a mosque. Super admins decide; a manager sees and can withdraw their own. */
export default async function Changes({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff('mosques.propose');
  const sp = await searchParams;
  const status = typeof sp.status === 'string' && (TABS as readonly string[]).includes(sp.status) ? sp.status : 'pending';
  const superAdmin = staff.role === 'super_admin';
  const all = await listChanges(status);
  const rows = superAdmin ? all : all.filter((a) => a.requester_email === staff.email);
  return (
    <>
      <PageHead
        title={superAdmin ? 'Managers’ asks' : 'My asks'}
        lead={
          superAdmin
            ? 'Managers can’t hide, show or edit a mosque themselves. Check each ask against the map before you approve it.'
            : 'Your asks to hide, show or edit a mosque, for a super admin to decide.'
        }
      />
      <LinkTabs
        label="Status"
        tabs={TABS.map((t) => ({
          href: `/admin/changes?status=${t}`,
          label: t[0].toUpperCase() + t.slice(1),
          current: t === status,
          count: t === 'pending' && status === 'pending' ? rows.length : undefined,
        }))}
      />
      {rows.length === 0 && <EmptyState title="Nothing here." />}
      {rows.map((a) => (
        <article key={a.id} className="item">
          <div className="item-head">
            <div>
              <h2>
                {a.kind === 'hide' ? 'Hide' : a.kind === 'show' ? 'Show again' : 'Edit'}:{' '}
                <Link href={`/admin/mosques/edit?id=${encodeURIComponent(a.place_id)}`}>{a.place_id}</Link>
              </h2>
              <p className="adm-muted">
                {a.requester_email ?? 'unknown'}, {ago(a.created_at)} ({when(a.created_at)})
              </p>
            </div>
          </div>
          <p className="item-text">{a.reason}</p>
          {a.changes && <pre className="adm-json">{pretty(a.changes)}</pre>}
          {a.decided_at && (
            <p className="adm-muted">
              {a.status} by {a.decided_by_email ?? 'them'} {when(a.decided_at)}
              {a.note ? `: ${a.note}` : ''}
            </p>
          )}
          {status === 'pending' && superAdmin && (
            <div className="adm-row">
              <ActionForm action={decideChange} hidden={{ id: a.id, decision: 'approved' }} submit="Approve and make it" />
              <ActionForm action={decideChange} hidden={{ id: a.id, decision: 'rejected' }} submit="Reject" danger>
                <Field label="Why (optional)">
                  <input className="text-input" name="note" maxLength={300} />
                </Field>
              </ActionForm>
            </div>
          )}
          {status === 'pending' && !superAdmin && (
            <ActionForm action={decideChange} hidden={{ id: a.id, decision: 'withdrawn' }} submit="Withdraw" quiet />
          )}
        </article>
      ))}
    </>
  );
}
