import Link from 'next/link';

import { KeysPanel } from '@/components/dashboard/keys-panel';
import { StandingNotice } from '@/components/dashboard/standing-notice';
import { UsageSummary } from '@/components/dashboard/usage-panel';
import { Alert } from '@/components/ui/alert';
import { Icon } from '@/components/ui/icon';
import { PageHead } from '@/components/ui/panel';
import { currentStaff } from '@/lib/admin/staff';
import { accountStatus, keysWithRecentUse, listKeys, usage, type KeyRow } from '@/lib/api-keys';
import { MAX_ACTIVE_KEYS, MAX_KEYS_PER_DAY } from '@/lib/keys';
import { localize } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { requireUser } from '@/lib/session';
import { UI } from '@/lib/ui';

/** The newest key, if it was made in the last 10 minutes (marked New). */
function freshKey(keys: KeyRow[]): string | null {
  const newest = keys.reduce<KeyRow | null>((a, k) => (!a || k.createdAt > a.createdAt ? k : a), null);
  return newest && Date.now() - newest.createdAt < 10 * 60 * 1000 ? newest.id : null;
}

/** Keys, with today's and the month's numbers beside them. */
export default async function DashboardPage() {
  const lang = await getLang();
  const t = UI[lang].dash;
  const user = await requireUser(lang);
  const [keys, status, staff] = await Promise.all([listKeys(user.id), accountStatus(user.id), lang === 'en' ? currentStaff() : null]);
  const shown = keysWithRecentUse(keys);
  const counts = await usage(user.id, shown.map((k) => k.id), 30);
  const active = keys.filter((k) => k.revokedAt === null).length;
  const fresh = freshKey(keys);

  return (
    <>
      <PageHead title={t.hello(user.name.split(' ')[0])} lead={t.lead(user.email)} />

      {staff && (
        <Alert tone="info" live={false}>
          {t.team}{' '}
          <Link href="/admin" className="font-semibold underline underline-offset-3">
            {t.openAdmin}
          </Link>
          .
        </Alert>
      )}

      {status.standing && <StandingNotice lang={lang} standing={status.standing} />}

      <div className="app-cols">
        <section className="stack" aria-labelledby="keys-h">
          <div className="sec-head">
            <h2 id="keys-h">{t.keys}</h2>
            <span>{t.keysLine(active, MAX_ACTIVE_KEYS)}</span>
          </div>
          <KeysPanel
            keys={keys}
            fresh={fresh}
            blocked={status.standing ? status.standing.kind : active >= MAX_ACTIVE_KEYS ? 'limit' : status.createdToday >= MAX_KEYS_PER_DAY ? 'daily' : null}
          />
          <p className="text-[13px] leading-[19px] text-ink-3">
            {t.limitsLine(status.dayLimit.toLocaleString('en-GB'))}{' '}
            <Link href={localize(lang, '/docs/rate-limits')} className="underline underline-offset-3 hover:text-ink">
              {UI[lang].docs}
            </Link>
          </p>
        </section>
        <aside className="stack" aria-label={t.usage}>
          <UsageSummary keys={shown} usage={counts} dayLimit={status.dayLimit} />
          {shown.length > 0 && (
            <Link href={localize(lang, '/dashboard/usage')} className="inline-flex items-center gap-1.5 text-[14px] font-semibold hover:text-ink-2">
              {UI[lang].usage.more} <Icon name="next" size={15} className="rtl:rotate-180" />
            </Link>
          )}
        </aside>
      </div>
    </>
  );
}
