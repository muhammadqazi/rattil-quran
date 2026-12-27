import Link from 'next/link';

import { Chip } from '@/components/ui/chip';
import { Panel, PageHead } from '@/components/ui/panel';
import { EmptyState } from '@/components/ui/states';
import { counts, listActivity } from '@/lib/admin/data';
import { ago } from '@/lib/admin/format';
import { can, ROLE_LABEL } from '@/lib/admin/roles';
import { requireStaff } from '@/lib/admin/staff';

const ROLE_TEXT = {
  super_admin:
    'You can do everything: requests, reports and messages, change and hide mosques, decide managers’ asks, and run Team, Developers and the Activity log.',
  manager:
    'You can read messages and reports, accept or pass on mosque requests, and ask for a mosque to be hidden, shown again or edited. A super admin decides those asks.',
} as const;

export default async function Overview() {
  const staff = await requireStaff('overview');
  const c = await counts();
  const all = can(staff.role, 'activity');
  const recent = await listActivity(all ? {} : { actor: staff.email }, 12);
  const tiles = [
    { href: '/admin/requests', n: c.requests, label: 'mosque requests to check' },
    ...(staff.role === 'super_admin' ? [{ href: '/admin/requests?status=escalated', n: c.escalated, label: 'requests passed to you' }] : []),
    { href: '/admin/reports', n: c.reports, label: c.urgent ? `problem reports (${c.urgent} about the Quran text)` : 'problem reports', hot: c.urgent > 0 },
    { href: '/admin/messages', n: c.messages, label: 'messages' },
    ...(staff.role === 'super_admin' ? [{ href: '/admin/changes', n: c.changes, label: 'managers’ asks to decide' }] : []),
  ];
  return (
    <>
      <PageHead title="Overview" lead="What is waiting. Everything you change here is written to the activity log with your name." />
      <ul className="tiles">
        {tiles.map((t) => (
          <li key={t.href}>
            <Link href={t.href} className={`tile${t.hot ? ' hot' : ''}`}>
              <strong>{t.n}</strong>
              <span>{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="app-cols">
        <Panel
          title={all ? 'Latest changes' : 'Your latest changes'}
          end={
            all && (
              <Link href="/admin/activity" className="text-[13px] text-ink-2 hover:text-ink">
                Activity log
              </Link>
            )
          }>
          {recent.length ? (
            <ul className="log">
              {recent.map((a) => (
                <li key={a.id}>
                  <span className="when">{ago(a.created_at)}</span>
                  <span className="who">{a.actor_email}</span>
                  <code className="act">{a.action}</code>
                  {a.target && <span className="what">{a.target}</span>}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon="list" title="Nothing yet." />
          )}
        </Panel>
        <div className="stack">
          {c.urgent > 0 && (
            <Panel tone="raised" title="Urgent">
              <p className="text-[14px] leading-[21px] text-ink-2">
                {c.urgent === 1 ? 'A report about the Quran text.' : `${c.urgent} reports about the Quran text.`} These come first.
              </p>
              <Link href="/admin/reports" className="btn btn-primary btn-sm mt-4">
                Open the reports
              </Link>
            </Panel>
          )}
          <Panel title="Your role" end={<Chip tone="on">{ROLE_LABEL[staff.role]}</Chip>}>
            <p className="text-[14px] leading-[21px] text-ink-2">{ROLE_TEXT[staff.role]}</p>
            {staff.role === 'super_admin' && <p className="mt-2 text-[13px] leading-[19px] text-ink-3">Team changes need a sign-in from the last 12 hours.</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
