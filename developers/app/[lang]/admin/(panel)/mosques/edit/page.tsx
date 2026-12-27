import Link from 'next/link';
import { notFound } from 'next/navigation';

import { changeMosque, decideChange } from '@/app/[lang]/admin/actions';
import { ActionForm, Field, SelectField } from '@/components/admin/forms';
import { getMosque, listActivity, listChanges, nearbyMosques, SOURCE_LABEL } from '@/lib/admin/data';
import { mapLink, pretty, when } from '@/lib/admin/format';
import { cleanPlaceId, KIND_OPTIONS } from '@/lib/admin/input';
import { can } from '@/lib/admin/roles';
import { requireStaff } from '@/lib/admin/staff';
import { Alert } from '@/components/ui/alert';
import { Panel, PageHead } from '@/components/ui/panel';

export default async function EditMosque({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const staff = await requireStaff('mosques.view');
  const id = cleanPlaceId((await searchParams).id);
  if (!id) notFound();
  const m = await getMosque(id);
  if (!m) notFound();
  const direct = can(staff.role, 'mosques.change');
  const [near, asks, history] = await Promise.all([
    nearbyMosques(m.lat, m.lng, 150, m.place_id),
    listChanges('pending', m.place_id),
    can(staff.role, 'activity') ? listActivity({ target: m.place_id }, 30) : Promise.resolve([]),
  ]);
  const verb = direct ? '' : 'Ask to ';
  return (
    <>
      <PageHead
        crumb={
          <>
            <Link href="/admin/mosques">Mosques</Link>
            <span className="sep" aria-hidden>
              /
            </span>
            <span>{m.name}</span>
          </>
        }
        title={m.name}
        lead={
          <>
            <span dir="ltr">{m.place_id}</span> · {SOURCE_LABEL[m.source] ?? m.source} ·{' '}
            <a href={mapLink(m.lat, m.lng)} target="_blank" rel="noreferrer noopener" className="underline underline-offset-3">
              open the map
            </a>
          </>
        }
      />

      {m.blocked && (
        <Alert tone="warn" live={false}>
          On the block list ({m.blocked}): never shown, whatever is set here.
        </Alert>
      )}
      {m.hidden_at && (
        <Alert tone="warn" live={false}>
          Hidden {when(m.hidden_at)} by {m.hidden_by}: {m.hidden_reason}
        </Alert>
      )}
      {m.edited_at && (
        <Alert tone="info" live={false}>
          Edited {when(m.edited_at)} by {m.edited_by}. Data reloads keep this edit.
        </Alert>
      )}
      {!direct && (
        <Alert tone="info" live={false}>
          As a manager, your changes go to a super admin, who makes them or not.
        </Alert>
      )}

      <div className="app-cols">
        <div className="stack">
          <Panel as="div" className="item-body">
            {m.photo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="adm-photo" src={m.photo_url} alt={`Photo of ${m.name}`} loading="lazy" />
            ) : (
              <div className="adm-photo none">No photo</div>
            )}
            <dl className="ui-dl">
              <dt>Kind</dt>
              <dd>{m.kind === 'prayer_room' ? 'Prayer room' : 'Mosque'}</dd>
              <dt>Address</dt>
              <dd>{m.address || '—'}</dd>
              <dt>Country</dt>
              <dd>{m.country || '—'}</dd>
              <dt>Place</dt>
              <dd>
                {m.lat}, {m.lng}
              </dd>
              <dt>Within 150 m</dt>
              <dd>
                {near.length
                  ? near.map((n, i) => (
                      <span key={n.place_id}>
                        {i > 0 && ', '}
                        <Link href={`/admin/mosques/edit?id=${encodeURIComponent(n.place_id)}`}>{n.name}</Link> ({n.metres} m
                        {n.hidden ? ', hidden' : ''})
                      </span>
                    ))
                  : 'nothing else'}
              </dd>
            </dl>
          </Panel>

          {asks.length > 0 && (
            <Panel title="Open asks">
              <div className="stack">
                {asks.map((a) => (
                  <div key={a.id} className="item">
                    <p className="item-text">
                      <strong className="font-semibold">{a.kind}</strong> asked by {a.requester_email ?? 'unknown'} on {when(a.created_at)}:{' '}
                      {a.reason}
                    </p>
                    {a.changes && <pre className="adm-json">{pretty(a.changes)}</pre>}
                    {can(staff.role, 'changes.decide') && (
                      <div className="adm-row">
                        <ActionForm action={decideChange} hidden={{ id: a.id, decision: 'approved' }} submit="Approve and make it" />
                        <ActionForm action={decideChange} hidden={{ id: a.id, decision: 'rejected' }} submit="Reject" danger />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Panel>
          )}

          {history.length > 0 && (
            <Panel title="History">
              <ul className="log">
                {history.map((h) => (
                  <li key={h.id}>
                    <span className="when">{when(h.created_at)}</span>
                    <span className="who">{h.actor_email}</span>
                    <code className="act">{h.action}</code>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <div className="stack">
          <Panel title={`${verb}${direct ? 'Edit' : 'edit'}`}>
            <ActionForm action={changeMosque} hidden={{ place_id: m.place_id, op: 'edit' }} submit={direct ? 'Save' : 'Send the ask'}>
              <div className="adm-fields">
                <Field label="Name">
                  <input className="text-input" name="name" defaultValue={m.name} maxLength={120} required />
                </Field>
                <SelectField label="Kind" name="kind" value={m.kind} options={KIND_OPTIONS} />
                <Field label="Address">
                  <input className="text-input" name="address" defaultValue={m.address ?? ''} maxLength={200} />
                </Field>
                <Field label="Country" hint="Two letters, like PK">
                  <input className="text-input" name="country" defaultValue={m.country ?? ''} maxLength={2} />
                </Field>
                <Field label="Latitude">
                  <input className="text-input" name="lat" defaultValue={String(m.lat)} inputMode="decimal" required />
                </Field>
                <Field label="Longitude">
                  <input className="text-input" name="lng" defaultValue={String(m.lng)} inputMode="decimal" required />
                </Field>
              </div>
              <Field label="Why">
                <input className="text-input" name="reason" maxLength={300} required placeholder="e.g. name corrected from the board outside" />
              </Field>
            </ActionForm>
          </Panel>

          <Panel title={`${verb}${m.hidden_at ? (direct ? 'Show again' : 'show again') : direct ? 'Hide' : 'hide'}`}>
            <p className="text-[14px] leading-[21px] text-ink-2">
              {m.hidden_at
                ? 'It comes back on the map within the hour.'
                : 'It leaves the map within the hour. The row stays, so it can be shown again.'}
            </p>
            <ActionForm
              action={changeMosque}
              hidden={{ place_id: m.place_id, op: m.hidden_at ? 'show' : 'hide' }}
              submit={direct ? (m.hidden_at ? 'Show again' : 'Hide') : 'Send the ask'}
              danger={!m.hidden_at}
              className="mt-4">
              <Field label="Why">
                <input
                  className="text-input"
                  name="reason"
                  maxLength={300}
                  required
                  placeholder={m.hidden_at ? '' : 'e.g. closed, or not a Sunni mosque'}
                />
              </Field>
            </ActionForm>
          </Panel>
        </div>
      </div>
    </>
  );
}
