import { changeRole, inviteStaff, revokeInvite } from '@/app/[lang]/admin/actions';
import { ActionForm, Field, SelectField } from '@/components/admin/forms';
import { Chip } from '@/components/ui/chip';
import { Disclosure } from '@/components/ui/disclosure';
import { Panel, PageHead } from '@/components/ui/panel';
import { EmptyState } from '@/components/ui/states';
import { Table } from '@/components/ui/table';
import { listTeam } from '@/lib/admin/data';
import { when } from '@/lib/admin/format';
import { INVITES_PER_DAY, MAX_STAFF, ROLE_LABEL, type StaffRole } from '@/lib/admin/roles';
import { requireStaff } from '@/lib/admin/staff';

export default async function Team() {
  const me = await requireStaff('team');
  const { staff, invites } = await listTeam();
  const inviteState = (i: (typeof invites)[number]) =>
    i.used_at ? `used ${when(i.used_at)}` : i.revoked_at ? 'cancelled' : i.open ? `open until ${when(i.expires_at)}` : 'expired';
  return (
    <>
      <PageHead
        title="Team"
        lead="Managers check mosque requests, reports and messages, and ask for mosque changes. Super admins can do everything, including this page. Team changes need a sign-in from the last 12 hours."
      />

      <div className="app-cols">
        <div className="stack">
          <Panel title="Invite someone">
            <p className="text-[14px] leading-[21px] text-ink-2">
              They sign in with Google or GitHub using this address, then open the link. Up to {INVITES_PER_DAY} invitations a day, {MAX_STAFF} staff
              in all.
            </p>
            <ActionForm action={inviteStaff} hidden={{}} submit="Create the invitation link" className="mt-4">
              <div className="adm-fields">
                <Field label="Email address">
                  <input className="text-input" name="email" type="email" maxLength={254} required autoComplete="off" />
                </Field>
                <SelectField
                  label="Role"
                  name="role"
                  value="manager"
                  options={[
                    { value: 'manager', label: 'Manager' },
                    { value: 'super_admin', label: 'Super admin' },
                  ]}
                />
              </div>
            </ActionForm>
          </Panel>

          <Panel
            title="Staff"
            end={
              <span className="text-[13px] text-ink-2">
                {staff.length} of {MAX_STAFF}
              </span>
            }>
            <Table caption="Staff">
              <thead>
                <tr>
                  <th scope="col">Who</th>
                  <th scope="col">Role</th>
                  <th scope="col">Last change</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <span className="font-semibold">{s.name}</span>
                      <div className="adm-muted adm-small">{s.email}</div>
                    </td>
                    <td className="adm-nowrap">
                      {ROLE_LABEL[s.role as StaffRole]}
                      {s.banned ? (
                        <Chip tone="solid" className="ms-2">
                          Banned
                        </Chip>
                      ) : null}
                    </td>
                    <td className="adm-nowrap">{when(s.last_action)}</td>
                    <td>
                      {s.id === me.id ? (
                        <Chip tone="muted">You</Chip>
                      ) : (
                        <Disclosure
                          bare
                          summary={
                            <>
                              Change <span className="sr-only">{s.name}</span>
                            </>
                          }>
                          <div className="stack pt-2">
                            <ActionForm
                              action={changeRole}
                              hidden={{ user_id: s.id, role: s.role === 'super_admin' ? 'manager' : 'super_admin' }}
                              submit={s.role === 'super_admin' ? 'Make manager' : 'Make super admin'}
                              quiet
                              confirm={s.role === 'super_admin' ? undefined : 'I’m sure: they get full access'}
                            />
                            <ActionForm
                              action={changeRole}
                              hidden={{ user_id: s.id, role: 'developer' }}
                              submit="Remove from staff"
                              danger
                              confirm="I’m sure"
                            />
                          </div>
                        </Disclosure>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </Panel>
        </div>

        <div className="stack">
          <Panel title="Roles">
            <div className="stack">
              <div>
                <p className="text-[14px] font-semibold">Manager</p>
                <p className="mt-1 text-[13px] leading-[19px] text-ink-2">
                  Mosque requests, problem reports and messages. Sees every mosque, and asks a super admin to hide, show or edit one.
                </p>
              </div>
              <div>
                <p className="text-[14px] font-semibold">Super admin</p>
                <p className="mt-1 text-[13px] leading-[19px] text-ink-2">
                  Everything a manager does, plus edits and hides directly, decides managers’ asks, and runs Team, Developers and the Activity log.
                </p>
              </div>
            </div>
          </Panel>

          <Panel title="Invitations">
            {invites.length === 0 ? (
              <EmptyState icon="mail" title="None yet." />
            ) : (
              <ul className="log">
                {invites.map((i) => (
                  <li key={i.id} className="py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{i.email}</span>
                      <span className="block text-[12px] text-ink-2">
                        {ROLE_LABEL[i.role as StaffRole]} · {inviteState(i)}
                        {i.invited_by_email ? ` · by ${i.invited_by_email}` : ''}
                      </span>
                    </span>
                    {i.open && <ActionForm action={revokeInvite} hidden={{ id: i.id }} submit="Cancel" danger />}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
