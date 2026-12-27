// The abuse guard: every hour (triggers.crons in wrangler.jsonc) it looks at rattil-developers and the
// website's form tables, acts where a rule says so, records what it saw in abuse_event and emails a
// short alert to ALERT_TO. Every window is measured from `now` (the schedule's time), never the clock.
//
// 1. Expired suspensions are lifted.
// 2. Key churn: an account that created more than 6 keys in 24 hours is suspended for 7 days.
// 3. Sign-up wave: more than 30 new accounts in an hour → alert only.
// 4. Limit pressure: an account refused at its day limit on 3 or more of the last 7 days → alert only
//    (it may need a raise).
// 5. Form flood: more than 50 website form entries in an hour → alert only.
// Each alert is recorded and emailed at most once in 24 hours. No network addresses, no places.

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const RULES = {
  churnKeys: 6,
  suspendDays: 7,
  signupsPerHour: 30,
  pressureDays: 3,
  pressureWindowDays: 7,
  formsPerHour: 50,
  /** An alert of the same kind (and account) is not repeated within this. */
  dedupeHours: 24,
  /** abuse_event rows older than this are deleted. */
  keepDays: 90,
} as const;

export const CHURN_REASON = 'Creating and deleting keys repeatedly';
const FROM = 'noreply@ratilquran.com';
const FORM_TABLES = ['mosque_submissions', 'reports', 'messages'] as const;

export type EventKind = 'day_limit' | 'suspended' | 'lifted' | 'signup_wave' | 'limit_pressure' | 'form_flood' | 'email';

export async function recordEvent(db: D1Database, kind: EventKind, userId: string | null, detail: string | null, now: number): Promise<void> {
  await db
    .prepare('INSERT INTO abuse_event (id, kind, user_id, detail, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(`evt_${crypto.randomUUID().replaceAll('-', '')}`, kind, userId, detail, now)
    .run();
}

/** Whether `kind` (for `userId`, or for nobody) was already recorded within the dedupe window. */
async function recent(db: D1Database, kind: EventKind, userId: string | null, now: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS x FROM abuse_event WHERE kind = ? AND user_id IS ? AND created_at > ? LIMIT 1')
    .bind(kind, userId, now - RULES.dedupeHours * HOUR)
    .first();
  return row !== null;
}

export type GuardReport = {
  lifted: string[];
  suspended: { userId: string; email: string; keys: number }[];
  signupWave: number | null;
  limitPressure: { userId: string; email: string; days: number; dayLimit: number }[];
  formFlood: Record<string, number> | null;
  email: 'none' | 'sent' | 'skipped' | 'failed';
  errors: string[];
};

const when = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

export async function runGuard(env: Env, now: number): Promise<GuardReport> {
  const db = env.DEV_DB;
  const report: GuardReport = { lifted: [], suspended: [], signupWave: null, limitPressure: [], formFlood: null, email: 'none', errors: [] };
  // Each rule on its own: one failing (a missing table, say) must not stop the others.
  const step = async (name: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (e) {
      report.errors.push(name);
      console.error(`guard: ${name} failed`, e instanceof Error ? e.message : String(e));
    }
  };

  await step('prune', async () => {
    await db.prepare('DELETE FROM abuse_event WHERE created_at < ?').bind(now - RULES.keepDays * DAY).run();
  });

  await step('lift', async () => {
    const { results } = await db.prepare('SELECT id FROM "user" WHERE suspended_until IS NOT NULL AND suspended_until <= ?').bind(now).all<{ id: string }>();
    for (const { id } of results) {
      const done = await db
        .prepare('UPDATE "user" SET suspended_until = NULL, suspend_reason = NULL WHERE id = ? AND suspended_until <= ?')
        .bind(id, now)
        .run();
      if (done.meta.changes === 1) {
        await recordEvent(db, 'lifted', id, null, now);
        report.lifted.push(id);
      }
    }
  });

  await step('key churn', async () => {
    const { results } = await db
      .prepare(
        `SELECT k.user_id AS userId, u.email AS email, COUNT(*) AS keys FROM api_key k JOIN "user" u ON u.id = k.user_id
         WHERE k.created_at > ? AND k.created_at <= ? AND u.banned = 0 AND (u.suspended_until IS NULL OR u.suspended_until < ?)
         GROUP BY k.user_id HAVING COUNT(*) > ?`,
      )
      .bind(now - DAY, now, now, RULES.churnKeys)
      .all<{ userId: string; email: string; keys: number }>();
    const until = now + RULES.suspendDays * DAY;
    for (const row of results) {
      // Suspended in the last 24 hours and lifted by hand since: leave them be.
      if (await recent(db, 'suspended', row.userId, now)) continue;
      await db.prepare('UPDATE "user" SET suspended_until = ?, suspend_reason = ? WHERE id = ?').bind(until, CHURN_REASON, row.userId).run();
      await recordEvent(db, 'suspended', row.userId, JSON.stringify({ reason: CHURN_REASON, until, keys_created_24h: row.keys }), now);
      report.suspended.push(row);
    }
  });

  await step('sign-up wave', async () => {
    const n = (await db.prepare('SELECT COUNT(*) AS n FROM "user" WHERE created_at > ? AND created_at <= ?').bind(now - HOUR, now).first<number>('n')) ?? 0;
    if (n > RULES.signupsPerHour && !(await recent(db, 'signup_wave', null, now))) {
      await recordEvent(db, 'signup_wave', null, JSON.stringify({ new_accounts_1h: n }), now);
      report.signupWave = n;
    }
  });

  await step('limit pressure', async () => {
    const { results } = await db
      .prepare(
        `SELECT e.user_id AS userId, u.email AS email, u.day_limit AS dayLimit, COUNT(DISTINCT date(e.created_at / 1000, 'unixepoch')) AS days
         FROM abuse_event e JOIN "user" u ON u.id = e.user_id
         WHERE e.kind = 'day_limit' AND e.created_at > ? AND e.created_at <= ?
         GROUP BY e.user_id HAVING days >= ?`,
      )
      .bind(now - RULES.pressureWindowDays * DAY, now, RULES.pressureDays)
      .all<{ userId: string; email: string; dayLimit: number; days: number }>();
    for (const row of results) {
      if (await recent(db, 'limit_pressure', row.userId, now)) continue;
      await recordEvent(db, 'limit_pressure', row.userId, JSON.stringify({ days_at_limit_7d: row.days, day_limit: row.dayLimit }), now);
      report.limitPressure.push(row);
    }
  });

  await step('form flood', async () => {
    const counts: Record<string, number> = {};
    for (const table of FORM_TABLES) {
      try {
        counts[table] = (await env.MOSQUES_DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE created_at > ? AND created_at <= ?`).bind(now - HOUR, now).first<number>('n')) ?? 0;
      } catch (e) {
        // The website makes these tables; until it has, there is nothing to count.
        console.error(`guard: cannot count ${table}`, e instanceof Error ? e.message : String(e));
      }
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    if (total > RULES.formsPerHour && !(await recent(db, 'form_flood', null, now))) {
      await recordEvent(db, 'form_flood', null, JSON.stringify({ entries_1h: counts }), now);
      report.formFlood = counts;
    }
  });

  await step('email', async () => {
    const text = alertText(report, now);
    if (!text) return;
    if (!env.EMAIL || !env.ALERT_TO) {
      report.email = 'skipped';
      await recordEvent(db, 'email', null, 'skipped: no EMAIL binding or ALERT_TO', now);
      return;
    }
    try {
      await env.EMAIL.send({ to: env.ALERT_TO, from: FROM, subject: text.subject, text: text.body });
      report.email = 'sent';
      await recordEvent(db, 'email', null, `sent: ${text.subject}`, now);
    } catch (e) {
      report.email = 'failed';
      const code = (e as { code?: string }).code ?? (e instanceof Error ? e.message : String(e));
      console.error('guard: email failed', code);
      await recordEvent(db, 'email', null, `failed: ${String(code).slice(0, 200)}`, now);
    }
  });

  return report;
}

/** The alert email for what this run found, or null when there is nothing new to say. */
export function alertText(r: GuardReport, now: number): { subject: string; body: string } | null {
  const parts: string[] = [];
  const subjects: string[] = [];
  if (r.suspended.length) {
    subjects.push(`${r.suspended.length} account${r.suspended.length > 1 ? 's' : ''} suspended`);
    parts.push(
      [
        `Suspended for ${RULES.suspendDays} days (until ${when(now + RULES.suspendDays * DAY)}), reason "${CHURN_REASON}":`,
        ...r.suspended.map((s) => `- ${s.userId} (${s.email}): ${s.keys} keys created in the last 24 hours.`),
        'Their keys stop working within a minute and they cannot create keys. The suspension lifts itself; to lift it early:',
        `  UPDATE user SET suspended_until = NULL, suspend_reason = NULL WHERE id = '<id>';`,
      ].join('\n'),
    );
  }
  if (r.signupWave !== null) {
    subjects.push('sign-up wave');
    parts.push(`Sign-up wave: ${r.signupWave} new accounts in the last hour (alert above ${RULES.signupsPerHour}). Nothing was done automatically.`);
  }
  if (r.limitPressure.length) {
    subjects.push('accounts at their day limit');
    parts.push(
      [
        `At their day limit on ${RULES.pressureDays} or more of the last ${RULES.pressureWindowDays} days (they may need a raise; nothing was done):`,
        ...r.limitPressure.map((p) => `- ${p.userId} (${p.email}): ${p.days} days, limit ${p.dayLimit.toLocaleString('en-GB')} a day.`),
      ].join('\n'),
    );
  }
  if (r.formFlood) {
    const f = r.formFlood;
    const total = Object.values(f).reduce((a, b) => a + b, 0);
    subjects.push('form flood');
    parts.push(
      `Form flood: ${total} website form entries in the last hour (mosque submissions ${f.mosque_submissions ?? '?'}, reports ${f.reports ?? '?'}, messages ${f.messages ?? '?'}; alert above ${RULES.formsPerHour}). Nothing was done automatically.`,
    );
  }
  if (!parts.length) return null;
  const subject = `Rattil API guard: ${subjects.join(', ')}`;
  const body = [
    `The hourly abuse check of api.ratilquran.com ran at ${when(now)}.`,
    ...parts,
    `Each alert is sent at most once in ${RULES.dedupeHours} hours. Everything is recorded in rattil-developers, table abuse_event.`,
  ].join('\n\n');
  return { subject, body: body + '\n' };
}
