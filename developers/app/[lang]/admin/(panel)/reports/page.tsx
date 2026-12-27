import Link from 'next/link';

import { ActionForm, Field } from '@/components/admin/forms';
import { markHandled } from '@/app/[lang]/admin/actions';
import { cleanPlaceId } from '@/lib/admin/input';
import { counts, listReports } from '@/lib/admin/data';
import { ago, when } from '@/lib/admin/format';
import { requireStaff } from '@/lib/admin/staff';
import { Chip } from '@/components/ui/chip';
import { PageHead } from '@/components/ui/panel';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState } from '@/components/ui/states';
import { LinkTabs } from '@/components/ui/tabs';

/** Only links to our own sites are made clickable; anything else is shown as text. */
const OURS = /^https:\/\/(ratilquran\.com|www\.ratilquran\.com|developers\.ratilquran\.com)\//;

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff('reports');
  const sp = await searchParams;
  const status = sp.status === 'done' ? 'done' : 'new';
  const pageNo = Math.max(1, Number.parseInt(String(sp.page ?? '1'), 10) || 1);
  const [{ rows, total }, c] = await Promise.all([listReports(status, pageNo), counts()]);
  const waiting = c.reports;
  return (
    <>
      <PageHead title="Problem reports" lead="From “Report a problem” on the website and in the app. Reports about the Quran text come first." />
      <LinkTabs
        label="Status"
        tabs={[
          { href: '/admin/reports', label: 'New', current: status === 'new', count: waiting },
          { href: '/admin/reports?status=done', label: 'Handled', current: status === 'done' },
        ]}
      />
      {rows.length === 0 && <EmptyState title="Nothing here." />}
      {rows.map((r) => {
        const place = cleanPlaceId(r.subject_ref);
        return (
          <article key={r.id} className={`item${r.urgent ? ' hot' : ''}`}>
            <div className="item-head">
              <div>
                <h2 className="flex flex-wrap items-center gap-2.5">
                  {r.urgent ? <Chip tone="solid">Urgent</Chip> : null}
                  {r.urgent ? 'Quran text: ' : ''}
                  {r.topic.replaceAll('_', ' ')}
                </h2>
                <p className="adm-muted">
                  {ago(r.created_at)} ({when(r.created_at)})
                </p>
              </div>
            </div>
            <p className="item-text adm-pre">{r.message}</p>
            <dl className="ui-dl">
              <dt>About</dt>
              <dd>
                {place ? (
                  <Link href={`/admin/mosques/edit?id=${encodeURIComponent(place)}`}>{place}</Link>
                ) : r.page_url && OURS.test(r.page_url) ? (
                  <a href={r.page_url} target="_blank" rel="noreferrer noopener">
                    {r.page_url}
                  </a>
                ) : (
                  r.page_url || r.subject_ref || '—'
                )}
              </dd>
              <dt>Sender</dt>
              <dd>{r.email ? <a href={`mailto:${r.email}`}>{r.email}</a> : 'no email'}</dd>
              {r.review_note && (
                <>
                  <dt>Team note</dt>
                  <dd className="adm-pre">{r.review_note}</dd>
                </>
              )}
            </dl>
            {status === 'new' ? (
              <ActionForm action={markHandled} hidden={{ table: 'reports', id: r.id }} submit="Mark as handled" className="adm-inline">
                <Field label="What was done (optional)">
                  <input className="text-input" name="note" maxLength={500} />
                </Field>
              </ActionForm>
            ) : (
              <ActionForm
                action={markHandled}
                hidden={{ table: 'reports', id: r.id, status: 'new' }}
                submit="Move back to new"
                quiet
                className="adm-inline"
              />
            )}
          </article>
        );
      })}
      <Pagination
        status={total === 1 ? '1 report' : `${total} reports`}
        prev={pageNo > 1 ? `/admin/reports?status=${status}&page=${pageNo - 1}` : null}
        next={total > pageNo * 50 ? `/admin/reports?status=${status}&page=${pageNo + 1}` : null}
      />
    </>
  );
}
