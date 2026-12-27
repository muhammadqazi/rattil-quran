import Link from '@/components/link';

import { gradeTone, type Hadith } from '@/lib/hadith';
import { fmt } from '@/lib/i18n/fmt';
import { getI18n } from '@/lib/i18n/server';

/**
 * English with ﷺ drawn in Amiri. The system fallback glyph on Apple devices adds «وآله»; Amiri's is
 * the standard صلى الله عليه وسلم.
 */
export function WithSalawat({ text }: { text: string }) {
  const parts = text.split('ﷺ');
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {p}
          {i < parts.length - 1 && (
            <span lang="ar" className="font-naskh">
              ﷺ
            </span>
          )}
        </span>
      ))}
    </>
  );
}

const TONE = {
  sahih: 'border-ink font-semibold text-ink',
  hasan: 'border-ink-3 text-ink-2',
  daif: 'border-dashed border-ink-3/60 text-ink-3',
  other: 'border-hairline text-ink-3',
} as const;

/** Each scholar's grade as a small chip: sound outlined in ink and bold, good in grey, weak dashed. */
export async function Grades({ grades }: { grades: Hadith['grades'] }) {
  if (!grades.length) return null;
  const { t } = await getI18n();
  return (
    <ul aria-label={t.hadith.grades} className="flex flex-wrap gap-2">
      {grades.map((g) => (
        <li key={`${g.by}-${g.grade}`} className={`rounded-full border px-3 py-1 text-[13px] leading-none ${TONE[gradeTone(g.grade)]}`}>
          {g.grade} <span className="font-normal text-ink-3">({g.by})</span>
        </li>
      ))}
    </ul>
  );
}

/** One hadith in a book: its citation (linking to its own page), the Arabic, the English and its grades. */
export async function HadithCard({ hadith, label, href }: { hadith: Hadith; label: string; href: string }) {
  const { t } = await getI18n();
  return (
    <article id={`h${hadith.n}`} className="scroll-mt-24 border-b border-hairline py-9">
      <Link
        href={href}
        className="inline-flex items-center rounded-full border border-hairline px-3 py-1 text-[13px] tabular-nums text-ink-3 transition-colors hover:border-accent hover:text-accent">
        {label} {hadith.ref}
      </Link>
      {hadith.ar && (
        <p lang="ar" dir="rtl" className="mt-5 font-naskh text-[calc(22px*var(--ar))] leading-[2.05] text-ink">
          {hadith.ar}
        </p>
      )}
      {hadith.en && (
        <p lang={hadith.english ? 'en' : undefined} className="mt-4 text-pretty text-[17px] leading-[1.75] text-translation">
          <WithSalawat text={hadith.en} />
        </p>
      )}
      {hadith.english && hadith.en && <p className="mt-2 text-[13px] text-ink-3">{fmt(t.hadith.inEnglish, { language: t.languageName })}</p>}
      {hadith.grades.length > 0 && (
        <div className="mt-5">
          <Grades grades={hadith.grades} />
        </div>
      )}
    </article>
  );
}
