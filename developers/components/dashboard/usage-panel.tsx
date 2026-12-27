import type { KeyRow, Usage } from '@/lib/api-keys';
import type { Locale } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { UI } from '@/lib/ui';

import { Alert } from '../ui/alert';
import { Disclosure } from '../ui/disclosure';
import { Panel } from '../ui/panel';
import { EmptyState } from '../ui/states';
import { Table } from '../ui/table';
import { formatCount, formatDay } from './format';

type Day = { day: string; count: number };

/** A rounded scale top: 10, 20, 50, 100, 200, 500 … */
function scaleTop(days: Day[]) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const step = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((m) => m * step).find((v) => v >= max) ?? max;
}

/** One bar a day on a baseline, today's in the text colour; the numbers are in the table below it. */
function Bars({ days, lang, small = false }: { days: Day[]; lang: Locale; small?: boolean }) {
  const top = scaleTop(days);
  return (
    <div aria-hidden>
      <div className={`usage-bars${small ? ' small' : ''}`}>
        {days.map((d) => (
          <div key={d.day} className="usage-col" data-label={`${formatDay(lang, d.day, true)}: ${formatCount(d.count)}`}>
            <div className="usage-bar" style={{ height: `${(d.count / top) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[12px] text-ink-3">
        <span>{days[0] ? formatDay(lang, days[0].day, true) : ''}</span>
        <span>{UI[lang].usage.today}</span>
      </div>
    </div>
  );
}

/** The same days as a table, behind "Show as a table". */
function DaysTable({ days, name, lang }: { days: Day[]; name: string; lang: Locale }) {
  const t = UI[lang].usage;
  return (
    <Disclosure
      bare
      summary={
        <>
          {t.asTable} <span className="sr-only">{t.forKey(name)}</span>
        </>
      }>
      <Table caption={t.caption(name)} className="mt-2 max-h-72 overflow-y-auto">
        <thead>
          <tr>
            <th scope="col">{t.day}</th>
            <th scope="col" className="text-end">
              {t.requests}
            </th>
          </tr>
        </thead>
        <tbody>
          {[...days].reverse().map((d) => (
            <tr key={d.day}>
              <td>{formatDay(lang, d.day)}</td>
              <td className="text-end tabular-nums">{formatCount(d.count)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Disclosure>
  );
}

/** Why there are no numbers: no keys yet, or the API's counts can't be reached. */
function NoUsage({ keys, usage, lang }: { keys: KeyRow[]; usage: Usage; lang: Locale }) {
  const t = UI[lang].usage;
  if (keys.length === 0) return <EmptyState icon="chart" title={t.noKeys} />;
  if (usage.available) return null;
  return (
    <Alert tone="info" live={false} title={t.unavailable}>
      <p>
        {t.reasons[usage.reason]} {t.still}
        {process.env.NODE_ENV === 'development' && t.devNote}
      </p>
    </Alert>
  );
}

/** The keys page's side column: today against the limit, the last 30 days, and a bar a day (all keys together). */
export async function UsageSummary({ keys, usage, dayLimit }: { keys: KeyRow[]; usage: Usage; dayLimit: number }) {
  const lang = await getLang();
  const t = UI[lang].usage;
  if (keys.length === 0 || !usage.available) return <NoUsage keys={keys} usage={usage} lang={lang} />;
  // Each key's list ends today (UTC) and covers the same days; the account's numbers are their sums.
  const days: Day[] = (usage.byKey[keys[0].id] ?? []).map((d, i) => ({ day: d.day, count: keys.reduce((n, k) => n + (usage.byKey[k.id]?.[i]?.count ?? 0), 0) }));
  const today = days.at(-1)?.count ?? 0;
  const total = days.reduce((n, d) => n + d.count, 0);
  const busiest = days.reduce((a, d) => (d.count > a.count ? d : a), days[0] ?? { day: '', count: 0 });
  const share = Math.min(1, today / Math.max(1, dayLimit));
  const accountLine = t.account(formatCount(today), formatCount(dayLimit));
  return (
    <>
      <Panel as="div" className="stat">
        <span className="stat-label">{t.accountLabel}</span>
        <span className="stat-n">{formatCount(today)}</span>
        <div className="meter" role="meter" aria-label={t.accountLabel} aria-valuemin={0} aria-valuemax={dayLimit} aria-valuenow={today} aria-valuetext={accountLine}>
          <div style={{ width: `${share * 100}%` }} />
        </div>
        <span className="stat-note">{accountLine}</span>
      </Panel>
      <Panel as="div" className="stat">
        <span className="stat-label">{t.last30}</span>
        <span className="stat-n">{formatCount(total)}</span>
        {total > 0 && <span className="stat-note">{t.busiest(formatDay(lang, busiest.day), formatCount(busiest.count))}</span>}
      </Panel>
      {days.length > 0 && (
        <Panel as="div" className="stack">
          <span className="stat-label">{t.perDay}</span>
          <Bars days={days} lang={lang} />
          <DaysTable days={days} name={UI[lang].dash.account} lang={lang} />
        </Panel>
      )}
    </>
  );
}

/** The usage page: one panel per key, with its bars and its table. */
export async function UsagePanel({ keys, usage }: { keys: KeyRow[]; usage: Usage }) {
  const lang = await getLang();
  const t = UI[lang].usage;
  if (keys.length === 0 || !usage.available) return <NoUsage keys={keys} usage={usage} lang={lang} />;
  return (
    <div className="stack">
      {keys.map((k) => {
        const days = usage.byKey[k.id] ?? [];
        const total = days.reduce((n, d) => n + d.count, 0);
        const today = days.at(-1)?.count ?? 0;
        return (
          <Panel
            key={k.id}
            headingLevel={2}
            title={
              <>
                {k.name}{' '}
                <code dir="ltr" className="ms-1 text-[13px] font-normal text-ink-3">
                  {k.prefix}…
                </code>
                {k.revokedAt !== null && <span className="ms-2 text-[13px] font-normal text-ink-3">{t.revoked}</span>}
              </>
            }
            end={<span className="text-[13px] text-ink-2">{t.summary(formatCount(total), formatCount(today))}</span>}>
            {total === 0 ? (
              <p className="text-[14px] text-ink-3">{t.none}</p>
            ) : (
              <div className="stack">
                <Bars days={days} lang={lang} small />
                <DaysTable days={days} name={k.name} lang={lang} />
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}
