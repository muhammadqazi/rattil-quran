'use client';

import Link from '@/components/link';
import { useMemo, useState } from 'react';

import { useI18n } from '@/components/i18n';
import { fmt } from '@/lib/i18n/fmt';

type S = { n: number; slug: string; name: string; meaning: string; arabic: string; verses: number; place: string };

// Bengali and Arabic-Indic digits count as numbers too, so ১৮ and ١٨ find surah 18.
const DIGITS = ['০১২৩৪৫৬৭৮৯', '٠١٢٣٤٥٦٧٨٩', '۰۱۲۳۴۵۶۷۸۹'];
const digits = (s: string) => s.replace(/[০-৯٠-٩۰-۹]/g, (d) => String(DIGITS.map((set) => set.indexOf(d)).find((i) => i >= 0)));
const norm = (s: string) => digits(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9؀-ۿ]/g, '');

/** All 114 surahs with an instant filter by name, meaning or number. */
export function SurahList({ surahs }: { surahs: S[] }) {
  const { ui, lang } = useI18n();
  const t = ui.surahList;
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const k = norm(q);
    if (!k) return surahs;
    return surahs.filter((s) => String(s.n) === k || norm(s.name).includes(k) || (s.meaning ? norm(s.meaning).includes(k) : false) || s.arabic.includes(q.trim()));
  }, [q, surahs]);

  return (
    <div>
      <label className="relative mx-auto block max-w-md">
        <span className="sr-only">{t.find}</span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.placeholder}
          className="h-12 w-full rounded-full border border-hairline bg-surface px-5 text-[16px] font-medium text-ink placeholder:text-ink-3 focus:border-accent focus:outline-none"
        />
      </label>
      <ol className="mt-10 grid gap-px overflow-hidden rounded-[20px] border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((s) => (
          <li key={s.n} className="bg-page">
            <Link href={`/quran/${s.slug}`} className="group flex items-center gap-4 p-5 transition-colors hover:bg-surface-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-full border border-hairline text-[14px] tabular-nums text-ink-2 group-hover:border-accent group-hover:text-accent">
                {s.n}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] text-ink">{s.name}</span>
                <span className="block truncate text-[14px] text-ink-2">
                  {s.meaning
                    ? fmt(t.line, { meaning: s.meaning, n: s.verses.toLocaleString(lang) })
                    : fmt(t.lineNoMeaning, { n: s.verses.toLocaleString(lang), place: s.place })}
                </span>
              </span>
              <span lang="ar" className="quran text-[24px] leading-none text-ink">
                {s.arabic}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {shown.length === 0 && <p className="mt-10 text-center text-[16px] text-ink-2">{fmt(t.none, { q })}</p>}
    </div>
  );
}
