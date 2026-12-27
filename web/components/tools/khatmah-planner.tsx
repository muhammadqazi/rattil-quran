'use client';

import Link from '@/components/link';
import { useState } from 'react';

import { useI18n } from '@/components/i18n';
import { Stepper } from '@/components/ui/stepper';
import { LANGUAGES } from '@/lib/i18n/config';
import type { Dict } from '@/lib/i18n/dictionaries/en';
import { fmt } from '@/lib/i18n/fmt';
import { plural } from '@/lib/i18n/plural';
import { rich } from '@/lib/i18n/rich';

type PageStart = { s: number; a: number; name: string; slug: string };

const PRESETS = [7, 10, 15, 20, 30, 60];

/** Split the 604 pages of the mushaf over the days you choose, with where each day begins. */
export function KhatmahPlanner({ pages, t }: { pages: PageStart[]; t: Dict['tools']['khatmah'] }) {
  const { lang } = useI18n();
  const tag = LANGUAGES[lang].tag;
  const n = (x: number) => x.toLocaleString(tag, { useGrouping: false });
  const [days, setDays] = useState(30);
  const total = pages.length;
  const plan = Array.from({ length: days }, (_, i) => {
    const from = Math.floor((i * total) / days) + 1;
    const to = Math.floor(((i + 1) * total) / days);
    return { day: i + 1, from, to, start: pages[from - 1] };
  });
  const perDay = (Math.round((total / days) * 10) / 10).toLocaleString(tag);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-center gap-2" role="radiogroup" aria-label={t.daysLabel}>
        {PRESETS.map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={days === d}
            onClick={() => setDays(d)}
            className={`rounded-full border px-4 py-2 text-[15px] transition-colors ${days === d ? 'border-accent bg-accent text-on-accent' : 'border-hairline text-ink-2 hover:text-ink'}`}>
            {plural(t.days, d, tag, n(d))}
          </button>
        ))}
        <span className="flex items-center gap-2 text-[15px] text-ink-2">
          {t.or}
          <Stepper
            value={days}
            onChange={setDays}
            min={1}
            max={365}
            label={t.count}
            text={`${n(days)} ${plural(t.unit, days, tag)}`}
            fewer={t.fewer}
            more={t.more}
          />
        </span>
      </div>
      <p className="mt-6 text-center text-[17px] text-ink" aria-live="polite">
        {fmt(days === 30 ? t.perDayJuz : t.perDay, { n: perDay })}
      </p>

      <ol className="mt-8 divide-y divide-hairline border-y border-hairline">
        {plan.map((p) => (
          <li key={p.day} className="flex items-baseline justify-between gap-4 py-3.5">
            <span className="text-[16px] text-ink">{fmt(t.day, { n: n(p.day) })}</span>
            <span className="text-end text-[15px] text-ink-2">
              {rich(fmt(t.pages, { from: n(p.from), to: n(p.to) }), {
                start: (
                  <Link href={`/quran/${p.start.slug}/${p.start.a}`} className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
                    {p.start.name} {n(p.start.s)}:{n(p.start.a)}
                  </Link>
                ),
              })}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
