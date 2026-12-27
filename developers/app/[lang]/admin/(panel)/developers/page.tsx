import { liftSuspension, setBanned, setDayLimit } from '@/app/[lang]/admin/actions';
import { ActionForm, Field, SelectField } from '@/components/admin/forms';
import { listDevelopers, PAGE_SIZE } from '@/lib/admin/data';
import { when } from '@/lib/admin/format';
import { isStaffRole, ROLE_LABEL } from '@/lib/admin/roles';
import { requireStaff } from '@/lib/admin/staff';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Disclosure } from '@/components/ui/disclosure';
import { PageHead } from '@/components/ui/panel';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState } from '@/components/ui/states';

const FILTERS = [
  ['', 'All'],
  ['keys', 'With keys'],
  ['suspended', 'Suspended'],
  ['banned', 'Banned'],
] as const;

export default async function Developers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff('developers');
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.trim().slice(0, 100) : '';
  const filter = typeof sp.filter === 'string' && FILTERS.some(([k]) => k === sp.filter) ? sp.filter : '';
  const pageNo = Math.max(1, Number.parseInt(String(sp.page ?? '1'), 10) || 1);
  const { rows, total } = await listDevelopers(q, filter, pageNo);
  const link = (page: number) => {
    const s = new URLSearchParams();
    if (q) s.set('q', q);
    if (filter) s.set('filter', filter);
    if (page > 1) s.set('page', String(page));
    return `/admin/developers${s.size ? `?${s}` : ''}`;
  };
  return (
    <>
      <PageHead
        title="Developers"
        lead="Accounts on developers.ratilquran.com. A ban signs them out and stops every key; it is shown to them with your reason."
      />
      <form className="ui-panel adm-filters" method="get" action="/admin/developers" role="search" aria-label="Filter accounts">
        <label className="adm-field wide">
          <span className="adm-label">Email or name</span>
          <input className="text-input" name="q" defaultValue={q} maxLength={100} />
        </label>
        <SelectField label="Show" name="filter" value={filter} options={FILTERS.map(([value, label]) => ({ value, label }))} />
        <div className="adm-filter-end">
          <Button type="submit" variant="primary" icon="search">
            Show
          </Button>
        </div>
      </form>
      {rows.length === 0 && <EmptyState icon="people" title="No accounts match." />}
      {rows.map((d) => {
        const staffAccount = isStaffRole(d.role);
        const suspended = d.suspended;
        return (
          <article key={d.id} className="item">
            <div className="item-head">
              <div>
                <h2>{d.name}</h2>
                <p className="adm-muted">
                  {d.email} · joined {when(d.created_at)} · {d.active_keys} active of {d.all_keys} keys · last used {d.last_used ?? 'never'}
                </p>
              </div>
              <div className="chips">
                {staffAccount && <Chip tone="muted">{ROLE_LABEL[d.role as 'manager']}</Chip>}
                {d.banned ? <Chip tone="solid">Banned</Chip> : null}
                {suspended ? <Chip tone="off">Suspended until {when(d.suspended_until)}</Chip> : null}
              </div>
            </div>
            {d.suspend_reason && <p className="adm-muted">Reason shown to them: {d.suspend_reason}</p>}
            {staffAccount ? (
              <p className="adm-muted">Staff accounts are changed on the Team page.</p>
            ) : d.id === staff.id ? null : (
              <Disclosure summary="Change">
                <div className="adm-row">
                  <ActionForm action={setDayLimit} hidden={{ user_id: d.id }} submit="Set the limit">
                    <Field label="Requests a day (whole account)">
                      <input className="text-input" name="day_limit" type="number" min={100} max={1000000} defaultValue={d.day_limit} required />
                    </Field>
                  </ActionForm>
                  {suspended && <ActionForm action={liftSuspension} hidden={{ user_id: d.id }} submit="Lift the suspension" />}
                  {d.banned ? (
                    <ActionForm action={setBanned} hidden={{ user_id: d.id, ban: '0' }} submit="Lift the ban" />
                  ) : (
                    <ActionForm
                      action={setBanned}
                      hidden={{ user_id: d.id, ban: '1' }}
                      submit="Ban"
                      danger
                      confirm="I’m sure: sign them out and stop their keys">
                      <Field label="Reason (shown to them)">
                        <input className="text-input" name="reason" maxLength={200} required />
                      </Field>
                    </ActionForm>
                  )}
                </div>
              </Disclosure>
            )}
          </article>
        );
      })}
      <Pagination
        status={total === 1 ? '1 account' : `${total} accounts`}
        prev={pageNo > 1 ? link(pageNo - 1) : null}
        next={total > pageNo * PAGE_SIZE ? link(pageNo + 1) : null}
      />
    </>
  );
}
