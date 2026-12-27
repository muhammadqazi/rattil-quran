import { desc } from 'drizzle-orm';

import { setRole } from '@/app/actions';
import { Select } from '@/components/ui/select';
import { db } from '@/db';
import { ROLES, user } from '@/db/schema';
import { requireRole } from '@/lib/dal';

export default async function People() {
  const me = await requireRole('admin', '/dashboard/people');
  const people = await db.select({ id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt }).from(user).orderBy(desc(user.createdAt));
  return (
    <div>
      <h1 className="text-[clamp(30px,4.4vw,42px)] leading-tight text-ink font-semibold tracking-[-0.02em]">People</h1>
      <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-ink-2">
        Readers keep bookmarks. Authors write and send articles for review. Moderators publish them. Admins also manage roles.
      </p>
      <ul className="mt-8 divide-y divide-hairline border-y border-hairline">
        {people.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-0">
              <p className="text-[17px] text-ink">{p.name}</p>
              <p className="text-[14px] text-ink-3">{p.email}</p>
            </div>
            {p.id === me.id ? (
              <span className="text-[14px] text-ink-3">{p.role} (you)</span>
            ) : (
              <form action={setRole} className="flex items-center gap-2">
                <input type="hidden" name="id" value={p.id} />
                <Select name="role" label={`Role for ${p.name}`} value={p.role} options={ROLES.map((r) => ({ value: r, label: r }))} align="end" className="w-40" />
                <button type="submit" className="rounded-full border border-hairline px-3 py-2 text-[14px] text-ink hover:border-accent">
                  Save
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
