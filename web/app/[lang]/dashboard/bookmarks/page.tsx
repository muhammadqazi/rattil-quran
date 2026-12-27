import { desc, eq } from 'drizzle-orm';
import Link from '@/components/link';

import { db } from '@/db';
import { bookmark } from '@/db/schema';
import { requireUser } from '@/lib/dal';
import { SURAHS, excerpt, versesOf } from '@/lib/quran';

export default async function Bookmarks() {
  const me = await requireUser('/dashboard/bookmarks');
  const rows = await db.select().from(bookmark).where(eq(bookmark.userId, me.id)).orderBy(desc(bookmark.createdAt));
  const surahs = new Map(await Promise.all([...new Set(rows.map((b) => b.surah))].map(async (n) => [n, await versesOf(n)] as const)));
  return (
    <div>
      <h1 className="text-[clamp(30px,4.4vw,42px)] leading-tight text-ink font-semibold tracking-[-0.02em]">Bookmarks</h1>
      {rows.length === 0 ? (
        <p className="mt-6 max-w-lg text-[17px] leading-relaxed text-ink-2">
          Tap Bookmark on any verse page and it is kept here, on every device you sign in on.{' '}
          <Link href="/quran" className="text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
            Open the Quran
          </Link>
          .
        </p>
      ) : (
        <ul className="mt-8 divide-y divide-hairline border-y border-hairline">
          {rows.map((b) => {
            const s = SURAHS[b.surah - 1];
            const v = surahs.get(b.surah)![b.ayah - 1];
            return (
              <li key={b.id}>
                <Link href={`/quran/${s.slug}/${b.ayah}`} className="block py-5 hover:text-accent">
                  <span className="text-[15px] text-ink">
                    {s.name} {b.surah}:{b.ayah}
                  </span>
                  <span className="mt-1 block text-[16px] leading-relaxed text-translation">{excerpt(v.en, 200)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
