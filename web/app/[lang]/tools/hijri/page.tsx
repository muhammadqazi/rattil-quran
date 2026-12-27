import type { Metadata } from 'next';

import { LANGUAGES } from '@/lib/i18n/config';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n, pageMeta } from '@/lib/i18n/server';

import { ToolPage } from '@/components/tools/tool-page';
import { KEY_DATES, addDays, hijriOf, utcDay } from '@/lib/hijri';
import { todayIn } from '@/lib/prayer';

// "Today" changes, so the page is worked out on each visit rather than frozen at build time.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  return pageMeta({ lang, path: '/tools/hijri', title: t.tools.hijri.metaTitle, description: t.tools.hijri.description });
}

async function Calendar() {
  const { lang, t, num } = await getI18n();
  const tx = t.tools.hijri;
  const tag = lang === 'en' ? 'en-GB' : LANGUAGES[lang].tag;
  const gregorian = (date: Date, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag, { timeZone: 'UTC', ...opts }).format(date);
  const relative = new Intl.RelativeTimeFormat(tag, { numeric: 'auto' });
  // "today", "tomorrow", "in 12 days", with the language's own plural, capitalised where it has capitals.
  const when = (days: number) => {
    const s = relative.format(days, 'day');
    return s.charAt(0).toLocaleUpperCase(tag) + s.slice(1);
  };
  const month = (m: number) => tx.months[m - 1];
  const year = (y: number) => y.toLocaleString(LANGUAGES[lang].tag, { useGrouping: false });
  // Weekday names from Intl, Monday first (12 Jan 2026 was a Monday).
  const weekdays = Array.from({ length: 7 }, (_, i) => gregorian(utcDay(2026, 1, 12 + i), { weekday: 'short' }));
  const { y, m, d } = todayIn('Asia/Riyadh');
  const today = utcDay(y, m, d);
  const h = hijriOf(today);

  let first = today;
  while (hijriOf(first).d !== 1) first = addDays(first, -1);
  const days: Date[] = [];
  for (let day = first; hijriOf(day).m === h.m; day = addDays(day, 1)) days.push(day);
  const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday

  const upcoming = KEY_DATES.map((k) => {
    for (let i = 0; i < 400; i++) {
      const day = addDays(today, i);
      const x = hijriOf(day);
      if (x.m === k.m && x.d === k.d) return { ...k, date: day, year: x.y, inDays: i };
    }
    return null;
  })
    .filter((x) => x !== null)
    .sort((a, b) => a.inDays - b.inDays);

  return (
    <>
      <div className="text-center">
        <p className="text-[clamp(40px,7vw,64px)] font-semibold leading-none tracking-[-0.02em] text-ink">
          {num(h.d)} {month(h.m)}
        </p>
        <p className="mt-3 text-[22px] text-accent">{fmt(tx.year, { y: year(h.y) })}</p>
        <p className="mt-2 text-[16px] text-ink-2">{gregorian(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </div>

      <section aria-label={`${month(h.m)} ${year(h.y)}`} className="mt-12 rounded-[20px] border border-hairline bg-surface p-5 sm:p-7">
        <h2 className="text-[20px] text-ink">
          {month(h.m)} {year(h.y)}
        </h2>
        <div className="mt-5 grid grid-cols-7 gap-1 text-center text-[12px] text-ink-3" aria-hidden>
          {weekdays.map((w) => (
            <span key={w} className="truncate">
              {w}
            </span>
          ))}
        </div>
        <ol className="mt-2 grid grid-cols-7 gap-1">
          {Array.from({ length: lead }, (_, i) => (
            <li key={`l${i}`} aria-hidden />
          ))}
          {days.map((day) => {
            const x = hijriOf(day);
            const isToday = x.d === h.d;
            return (
              <li key={x.d} className={`rounded-xl px-1 py-2 text-center ${isToday ? 'bg-accent text-on-accent' : ''}`} aria-current={isToday ? 'date' : undefined}>
                <span className="block text-[17px] tabular-nums">{num(x.d)}</span>
                <span className={`block text-[11px] tabular-nums ${isToday ? 'opacity-80' : 'text-ink-3'}`}>{gregorian(day, { day: 'numeric', month: 'short' })}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="dates" className="mt-14">
        <h2 id="dates" className="text-[24px] text-ink font-semibold tracking-[-0.02em]">
          {tx.coming}
        </h2>
        <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
          {upcoming.map((k) => (
            <li key={k.key} className="flex items-baseline justify-between gap-4 py-4">
              <span>
                <span className="block text-[18px] text-ink">{tx.events[k.key]}</span>
                <span className="block text-[14px] text-ink-3">{fmt(tx.date, { d: num(k.d), month: month(k.m), y: year(k.year) })}</span>
              </span>
              <span className="text-end">
                <span className="block text-[16px] text-ink">{gregorian(k.date, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</span>
                <span className="block text-[13px] text-ink-3">{when(k.inDays)}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[14px] leading-relaxed text-ink-3">{tx.note}</p>
      </section>
    </>
  );
}

export default async function HijriPage() {
  const { t } = await getI18n();
  return (
    <ToolPage slug="hijri" title={t.tools.hijri.title} intro={t.tools.hijri.intro}>
      <Calendar />
    </ToolPage>
  );
}
