import { ActionForm, Field } from '@/components/admin/forms';
import { markHandled } from '@/app/[lang]/admin/actions';
import { counts, listMessages } from '@/lib/admin/data';
import { ago, when } from '@/lib/admin/format';
import { requireStaff } from '@/lib/admin/staff';
import { PageHead } from '@/components/ui/panel';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState } from '@/components/ui/states';
import { LinkTabs } from '@/components/ui/tabs';

export default async function Messages({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff('messages');
  const sp = await searchParams;
  const status = sp.status === 'done' ? 'done' : 'new';
  const pageNo = Math.max(1, Number.parseInt(String(sp.page ?? '1'), 10) || 1);
  const [{ rows, total }, c] = await Promise.all([listMessages(status, pageNo), counts()]);
  const waiting = c.messages;
  return (
    <>
      <PageHead title="Messages" lead="From the Contact page. Reply from your own email; then mark the message as handled." />
      <LinkTabs
        label="Status"
        tabs={[
          { href: '/admin/messages', label: 'New', current: status === 'new', count: waiting },
          { href: '/admin/messages?status=done', label: 'Handled', current: status === 'done' },
        ]}
      />
      {rows.length === 0 && <EmptyState title="Nothing here." />}
      {rows.map((m) => (
        <article key={m.id} className="item">
          <div className="item-head">
            <div>
              <h2>{m.name}</h2>
              <p className="adm-muted">
                <a href={`mailto:${m.email}`}>{m.email}</a> · {m.subject} · {ago(m.created_at)} ({when(m.created_at)})
              </p>
            </div>
          </div>
          <p className="item-text adm-pre">{m.message}</p>
          {m.review_note && <p className="adm-muted">Team note: {m.review_note}</p>}
          {status === 'new' ? (
            <ActionForm action={markHandled} hidden={{ table: 'messages', id: m.id }} submit="Mark as handled" className="adm-inline">
              <Field label="Note (optional)">
                <input className="text-input" name="note" maxLength={500} />
              </Field>
            </ActionForm>
          ) : (
            <ActionForm
              action={markHandled}
              hidden={{ table: 'messages', id: m.id, status: 'new' }}
              submit="Move back to new"
              quiet
              className="adm-inline"
            />
          )}
        </article>
      ))}
      <Pagination
        status={total === 1 ? '1 message' : `${total} messages`}
        prev={pageNo > 1 ? `/admin/messages?status=${status}&page=${pageNo - 1}` : null}
        next={total > pageNo * 50 ? `/admin/messages?status=${status}&page=${pageNo + 1}` : null}
      />
    </>
  );
}
