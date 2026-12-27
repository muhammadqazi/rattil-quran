import Link from 'next/link';

import { SelectField } from '@/components/admin/forms';
import { KIND_OPTIONS } from '@/lib/admin/input';
import { countries, listMosques, mosqueFilters, SOURCE_LABEL, SOURCES } from '@/lib/admin/data';
import { requireStaff } from '@/lib/admin/staff';
import { Button, ButtonLink } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { PageHead } from '@/components/ui/panel';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState } from '@/components/ui/states';
import { Table } from '@/components/ui/table';

export default async function Mosques({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaff('mosques.view');
  const f = mosqueFilters(await searchParams);
  const [{ rows, total, pages }, list] = await Promise.all([listMosques(f), countries()]);
  const query = (page: number) => {
    const p = new URLSearchParams();
    for (const k of ['q', 'country', 'source', 'kind', 'status', 'photo'] as const) if (f[k]) p.set(k, f[k]);
    if (page > 1) p.set('page', String(page));
    const s = p.toString();
    return `/admin/mosques${s ? `?${s}` : ''}`;
  };
  return (
    <>
      <PageHead
        title="Mosques"
        lead="Everything in the mosque list, hidden ones too. Hiding keeps the row; it just stops the API and the website showing it."
      />

      <form className="ui-panel adm-filters" method="get" action="/admin/mosques" role="search" aria-label="Filter mosques">
        <label className="adm-field wide">
          <span className="adm-label">Name, address or id</span>
          <input className="text-input" name="q" defaultValue={f.q} maxLength={100} placeholder="e.g. Faisal or osm:way/123" />
        </label>
        <SelectField
          label="Country"
          name="country"
          value={f.country}
          options={[
            { value: '', label: 'Any' },
            { value: 'NONE', label: 'None set' },
            ...list.map((c) => ({ value: c.country, label: c.country, hint: c.n.toLocaleString('en-GB') })),
          ]}
        />
        <SelectField
          label="Source"
          name="source"
          value={f.source}
          options={[{ value: '', label: 'Any' }, ...SOURCES.map((s) => ({ value: s, label: SOURCE_LABEL[s] }))]}
        />
        <SelectField label="Kind" name="kind" value={f.kind} options={[{ value: '', label: 'Any' }, ...KIND_OPTIONS]} />
        <SelectField
          label="Status"
          name="status"
          value={f.status}
          options={[
            { value: '', label: 'Any' },
            { value: 'shown', label: 'Shown' },
            { value: 'hidden', label: 'Hidden' },
            { value: 'edited', label: 'Edited by staff' },
            { value: 'blocked', label: 'On the block list' },
          ]}
        />
        <SelectField
          label="Photo"
          name="photo"
          value={f.photo}
          options={[
            { value: '', label: 'Any' },
            { value: 'yes', label: 'Has a photo' },
            { value: 'no', label: 'No photo' },
          ]}
        />
        <div className="adm-filter-end">
          <Button type="submit" variant="primary" icon="search">
            Show
          </Button>
          <ButtonLink href="/admin/mosques">Clear</ButtonLink>
        </div>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon="pin"
          title="No mosques match."
          action={
            <ButtonLink href="/admin/mosques" size="sm">
              Clear the filters
            </ButtonLink>
          }
        />
      ) : (
        <Table caption="Mosques">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Country</th>
              <th scope="col">Source</th>
              <th scope="col">Status</th>
              <th scope="col">Photo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.place_id}>
                <td>
                  <Link href={`/admin/mosques/edit?id=${encodeURIComponent(m.place_id)}`} className="font-semibold hover:text-ink-2">
                    {m.name}
                  </Link>
                  <div className="adm-muted adm-small">
                    {m.kind === 'prayer_room' ? 'Prayer room' : 'Mosque'}
                    {m.address ? `, ${m.address}` : ''}
                  </div>
                </td>
                <td>{m.country ?? '—'}</td>
                <td className="adm-nowrap">{SOURCE_LABEL[m.source] ?? m.source}</td>
                <td>
                  <span className="chips">
                    {m.blocked ? <Chip tone="solid">Blocked</Chip> : m.hidden_at ? <Chip tone="off">Hidden</Chip> : <Chip tone="on">Shown</Chip>}
                    {m.edited_at && <Chip tone="muted">Edited</Chip>}
                  </span>
                </td>
                <td>{m.photo_url ? 'Yes' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination
        status={`${total.toLocaleString('en-GB')} ${total === 1 ? 'mosque' : 'mosques'}${pages > 1 ? `, page ${f.page} of ${pages.toLocaleString('en-GB')}` : ''}`}
        prev={f.page > 1 ? query(f.page - 1) : null}
        next={f.page < pages ? query(f.page + 1) : null}
      />
    </>
  );
}
