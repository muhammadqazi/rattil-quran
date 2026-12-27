import Link from 'next/link';

import { ActionForm, ApproveForm, Field } from '@/components/admin/forms';
import { decideRequest } from '@/app/[lang]/admin/actions';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { Disclosure } from '@/components/ui/disclosure';
import { PageHead } from '@/components/ui/panel';
import { Pagination } from '@/components/ui/pagination';
import { EmptyState } from '@/components/ui/states';
import { LinkTabs } from '@/components/ui/tabs';
import { counts, listSubmissions, REQUEST_STATUSES } from '@/lib/admin/data';
import { ago, mapLink, when } from '@/lib/admin/format';
import { VERDICT_LABEL } from '@/lib/admin/names';
import { can } from '@/lib/admin/roles';
import { requireStaff } from '@/lib/admin/staff';

const TAB_LABEL: Record<string, string> = {
  new: 'New',
  escalated: 'Passed to super admin',
  approved: 'Accepted',
  rejected: 'Rejected',
  duplicate: 'Duplicates',
};

export default async function Requests({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff('requests.decide');
  const sp = await searchParams;
  const status = typeof sp.status === 'string' && (REQUEST_STATUSES as readonly string[]).includes(sp.status) ? sp.status : 'new';
  const pageNo = Math.max(1, Number.parseInt(String(sp.page ?? '1'), 10) || 1);
  const [{ rows, total }, c] = await Promise.all([listSubmissions(status, pageNo), counts()]);
  const superAdmin = staff.role === 'super_admin';
  const decidable = status === 'new' || (superAdmin && status === 'escalated');
  const here = (extra: Record<string, string | number>) =>
    `/admin/requests?${new URLSearchParams({ status, ...(pageNo > 1 ? { page: String(pageNo) } : {}), ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [k, String(v)])) })}`;
  // The open request: the one asked for, or the first in the list.
  const s = rows.find((r) => r.id === sp.id) ?? rows[0];
  const waiting: Record<string, number> = { new: c.requests, escalated: c.escalated };

  return (
    <>
      <PageHead
        title="Mosque requests"
        lead={`Sent on ratilquran.com/mosques/add. Accept only a Sunni mosque or prayer room that is really there; correct the name and place first if needed.${superAdmin ? '' : ' Anything you are unsure about, pass to a super admin.'}`}
      />
      <LinkTabs
        label="Status"
        tabs={REQUEST_STATUSES.map((st) => ({
          href: `/admin/requests?status=${st}`,
          label: TAB_LABEL[st],
          current: st === status,
          count: waiting[st],
        }))}
      />

      {!s ? (
        <EmptyState title="Nothing here." />
      ) : (
        <div className="split">
          <div className="stack">
            <ul className="pick" aria-label={total === 1 ? '1 request' : `${total} requests`}>
              {rows.map((r) => {
                const flag = Boolean(r.verdict) || r.nearby.some((n) => n.metres <= 50 && !n.hidden);
                return (
                  <li key={r.id}>
                    <Link href={here({ id: r.id })} aria-current={r.id === s.id ? 'true' : undefined}>
                      <span className="pick-text">
                        <span className="pick-name">{r.name}</span>
                        <span className="pick-meta">
                          {r.kind === 'prayer_room' ? 'Prayer room' : 'Mosque'} · {r.country ?? '—'} · {ago(r.created_at)}
                        </span>
                      </span>
                      {flag && <span className="ui-chip ui-chip-off">Check</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Pagination
              status={`${(pageNo - 1) * 20 + 1}–${(pageNo - 1) * 20 + rows.length} of ${total}`}
              prev={pageNo > 1 ? `/admin/requests?status=${status}&page=${pageNo - 1}` : null}
              next={total > pageNo * 20 ? `/admin/requests?status=${status}&page=${pageNo + 1}` : null}
            />
          </div>
          <Request s={s} staff={staff} status={status} decidable={decidable} />
        </div>
      )}
    </>
  );
}

type Row = Awaited<ReturnType<typeof listSubmissions>>['rows'][number];

function Request({ s, staff, status, decidable }: { s: Row; staff: Awaited<ReturnType<typeof requireStaff>>; status: string; decidable: boolean }) {
  const superAdmin = staff.role === 'super_admin';
  const flagged = Boolean(s.verdict) || s.nearby.some((n) => n.metres <= 50 && !n.hidden);
  return (
    <article className={`item${flagged ? ' hot' : ''}`} aria-labelledby={`req-${s.id}`}>
      <div className="item-head">
        <div>
          <h2 id={`req-${s.id}`}>{s.name}</h2>
          <p>
            {s.kind === 'prayer_room' ? 'Prayer room' : 'Mosque'} · {s.country ?? 'no country'} · sent {ago(s.created_at)} ({when(s.created_at)})
          </p>
        </div>
        <ButtonLink href={mapLink(s.lat, s.lng)} size="sm" icon="pin" target="_blank" rel="noreferrer noopener">
          Open the map
        </ButtonLink>
      </div>
      <div className="item-body">
        {s.photo_key ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="adm-photo" src={`/api/admin/upload/${s.id}`} alt={`Photo sent for ${s.name}`} loading="lazy" />
        ) : (
          <div className="adm-photo none">No photo</div>
        )}
        <dl className="ui-dl">
          <dt>Address</dt>
          <dd>{s.address || '—'}</dd>
          <dt>Place</dt>
          <dd dir="ltr" className="text-start">
            {s.lat}, {s.lng}
          </dd>
          <dt>Notes</dt>
          <dd className="adm-pre">{s.notes || '—'}</dd>
          <dt>Photo credit</dt>
          <dd>{s.photo_credit || '—'}</dd>
          <dt>Sender</dt>
          <dd>{s.email ? <a href={`mailto:${s.email}`}>{s.email}</a> : 'no email'}</dd>
          {s.review_note && (
            <>
              <dt>Team note</dt>
              <dd className="adm-pre">{s.review_note}</dd>
            </>
          )}
          {s.mosque_place_id && (
            <>
              <dt>Now on the map as</dt>
              <dd>
                <Link href={`/admin/mosques/edit?id=${encodeURIComponent(s.mosque_place_id)}`}>{s.mosque_place_id}</Link>
              </dd>
            </>
          )}
        </dl>
      </div>

      {(s.verdict || s.nearby.length > 0) && (
        <Alert tone={flagged ? 'warn' : 'info'} live={false}>
          {s.verdict && <p>The {VERDICT_LABEL[s.verdict] ?? s.verdict}.</p>}
          {s.nearby.length > 0 && (
            <p className="item-nearby">
              Already within 150 m:{' '}
              {s.nearby.map((n, i) => (
                <span key={n.place_id}>
                  {i > 0 && '; '}
                  <Link href={`/admin/mosques/edit?id=${encodeURIComponent(n.place_id)}`}>{n.name}</Link>, {n.metres} m ({n.source}
                  {n.hidden ? ', hidden' : ''})
                </span>
              ))}
            </p>
          )}
        </Alert>
      )}

      {decidable && (
        <div className="item-actions">
          <Disclosure summary="Accept" defaultOpen={!flagged} key={`a-${s.id}`}>
            <ApproveForm
              sub={{
                id: s.id,
                name: s.name,
                kind: s.kind,
                lat: s.lat,
                lng: s.lng,
                address: s.address,
                country: s.country,
                photo: Boolean(s.photo_key),
                photo_credit: s.photo_credit,
              }}
              canOverride={can(staff.role, 'requests.override')}
              flagged={flagged}
            />
          </Disclosure>
          <Disclosure summary="Reject or mark as a duplicate" key={`r-${s.id}`}>
            <div className="adm-row">
              <ActionForm action={decideRequest} hidden={{ id: s.id, decision: 'duplicate' }} submit="It’s a duplicate" quiet>
                <Field label="Which mosque (optional)">
                  <input className="text-input" name="note" maxLength={500} />
                </Field>
              </ActionForm>
              <ActionForm action={decideRequest} hidden={{ id: s.id, decision: 'rejected' }} submit="Reject" danger>
                <Field label="Why">
                  <input className="text-input" name="note" maxLength={500} required />
                </Field>
              </ActionForm>
            </div>
          </Disclosure>
          {!superAdmin && (
            <Disclosure summary="Pass to a super admin" key={`e-${s.id}`}>
              <ActionForm action={decideRequest} hidden={{ id: s.id, decision: 'escalated' }} submit="Pass it on">
                <Field label="What should they check?">
                  <input className="text-input" name="note" maxLength={500} required />
                </Field>
              </ActionForm>
            </Disclosure>
          )}
        </div>
      )}
      {superAdmin && (status === 'rejected' || status === 'duplicate') && (
        <ActionForm action={decideRequest} hidden={{ id: s.id, decision: 'new' }} submit="Open again" quiet />
      )}
    </article>
  );
}
