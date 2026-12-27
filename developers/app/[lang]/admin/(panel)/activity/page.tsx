import { listActivity } from '@/lib/admin/data';
import { pretty, when } from '@/lib/admin/format';
import { requireStaff } from '@/lib/admin/staff';
import { Button, ButtonLink } from '@/components/ui/button';
import { Disclosure } from '@/components/ui/disclosure';
import { PageHead } from '@/components/ui/panel';
import { EmptyState } from '@/components/ui/states';
import { Table } from '@/components/ui/table';

export default async function Activity({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff('activity');
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === 'string' ? (sp[k] as string).trim().slice(0, 120) : '');
  const f = { actor: one('actor'), target: one('target'), action: one('action') };
  const rows = await listActivity(f, 300);
  return (
    <>
      <PageHead title="Activity log" lead="Every change made in the panel, newest first (the last 300 that match)." />
      <form className="ui-panel adm-filters" method="get" action="/admin/activity" role="search" aria-label="Filter the log">
        <label className="adm-field">
          <span className="adm-label">Who (email)</span>
          <input className="text-input" name="actor" defaultValue={f.actor} />
        </label>
        <label className="adm-field">
          <span className="adm-label">Action starts with</span>
          <input className="text-input" name="action" defaultValue={f.action} placeholder="e.g. mosque. or team." />
        </label>
        <label className="adm-field">
          <span className="adm-label">About (id)</span>
          <input className="text-input" name="target" defaultValue={f.target} />
        </label>
        <div className="adm-filter-end">
          <Button type="submit" variant="primary" icon="search">
            Show
          </Button>
          <ButtonLink href="/admin/activity">Clear</ButtonLink>
        </div>
      </form>
      {rows.length === 0 ? (
        <EmptyState icon="list" title="Nothing matches." />
      ) : (
        <Table caption="Activity">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Who</th>
              <th scope="col">Action</th>
              <th scope="col">About</th>
              <th scope="col">Detail</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="adm-nowrap">{when(a.created_at)}</td>
                <td>
                  {a.actor_email}
                  <div className="adm-muted adm-small">{a.actor_role}</div>
                </td>
                <td>
                  <code className="act">{a.action}</code>
                </td>
                <td className="adm-break">{a.target ?? '—'}</td>
                <td>
                  {a.detail && (
                    <Disclosure bare summary="Show">
                      <pre className="adm-json">{pretty(a.detail)}</pre>
                    </Disclosure>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}
