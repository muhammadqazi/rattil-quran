import { desc, eq } from 'drizzle-orm';
import Link from '@/components/link';

import { NextPrayer } from '@/components/prayer/next-prayer';
import { db } from '@/db';
import { bookmark, post } from '@/db/schema';
import { atLeast, requireUser } from '@/lib/dal';
import { CITIES, LABELS, SALAH, timesOn, todayIn } from '@/lib/prayer';
import { SURAHS } from '@/lib/quran';

/** The app's home, on the web: where you left off, the next prayer, your writing, the tools. */
export default async function Overview() {
  const me = await requireUser();
  const marks = await db.select().from(bookmark).where(eq(bookmark.userId, me.id)).orderBy(desc(bookmark.createdAt)).limit(1);
  const last = marks[0];
  const lastSurah = last ? SURAHS[last.surah - 1] : null;
  const drafts = atLeast(me, 'author') ? await db.select({ id: post.id }).from(post).where(eq(post.authorId, me.id)) : [];
  const waiting = atLeast(me, 'moderator') ? await db.select({ id: post.id }).from(post).where(eq(post.status, 'review')) : [];

  const makkah = CITIES[0];
  const { y, m, d } = todayIn(makkah.tz);
  const t = timesOn(makkah.lat, makkah.lng, y, m, d, { country: makkah.country });

  return (
    <div>
      <h1 className="text-[clamp(30px,4.4vw,42px)] leading-tight tracking-[-0.02em] text-ink font-semibold">Assalamu alaikum, {me.name.split(' ')[0]}</h1>

      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <section className="rounded-[20px] border border-hairline bg-surface p-7">
          <h2 className="text-[15px] text-ink-2">Continue reading</h2>
          {lastSurah && last ? (
            <>
              <p className="mt-3 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink">{lastSurah.name}</p>
              <p lang="ar" className="quran text-[24px] text-accent">
                {lastSurah.arabic}
              </p>
              <Link href={`/quran/${lastSurah.slug}#v${last.ayah}`} className="mt-4 inline-block rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent">
                Resume at verse {last.ayah}
              </Link>
            </>
          ) : (
            <>
              <p className="mt-3 text-[17px] leading-relaxed text-ink-2">Bookmark a verse while you read and it will wait for you here.</p>
              <Link href="/quran" className="mt-4 inline-block rounded-full bg-accent px-5 py-2.5 text-[15px] font-semibold text-on-accent">
                Open the Quran
              </Link>
            </>
          )}
        </section>

        <section className="rounded-[20px] border border-hairline bg-surface p-7">
          <h2 className="text-[15px] text-ink-2">Next prayer in Makkah</h2>
          <div className="mt-3">
            <NextPrayer times={SALAH.map((p) => ({ name: LABELS[p].en, at: t[p].toISOString() }))} />
          </div>
          <Link href="/prayer-times" className="mt-4 inline-block text-[15px] text-ink underline decoration-ink-3 underline-offset-4 hover:decoration-ink">
            Prayer times where you are
          </Link>
        </section>
      </div>

      {(drafts.length > 0 || waiting.length > 0 || atLeast(me, 'author')) && (
        <section className="mt-4 grid gap-4 md:grid-cols-2">
          {atLeast(me, 'author') && (
            <Link href="/dashboard/articles" className="rounded-[20px] border border-hairline p-7 transition-colors hover:border-accent">
              <h2 className="text-[20px] text-ink">My articles</h2>
              <p className="mt-2 text-[15px] text-ink-2">{drafts.length ? `${drafts.length} in total` : 'Write your first article'}</p>
            </Link>
          )}
          {atLeast(me, 'moderator') && (
            <Link href="/dashboard/review" className="rounded-[20px] border border-hairline p-7 transition-colors hover:border-accent">
              <h2 className="text-[20px] text-ink">Review</h2>
              <p className="mt-2 text-[15px] text-ink-2">{waiting.length ? `${waiting.length} waiting for review` : 'Nothing waiting'}</p>
            </Link>
          )}
        </section>
      )}

      <section className="mt-14">
        <h2 className="text-[22px] text-ink">Tools</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {[
            ['/tools/qibla', 'Qibla'],
            ['/tools/tasbih', 'Tasbih'],
            ['/tools/hijri', 'Hijri calendar'],
            ['/tools/khatmah', 'Khatmah planner'],
            ['/tools/zakat', 'Zakat'],
            ['/juz', 'Read by juz'],
          ].map(([href, label]) => (
            <li key={href}>
              <Link href={href} className="inline-block rounded-full border border-hairline px-4 py-2 text-[15px] text-ink-2 hover:border-accent hover:text-accent">
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
