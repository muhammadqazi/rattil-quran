'use server';

import { revalidatePath } from 'next/cache';

import { inviteEmail } from '@/lib/admin/email';
import { geohash, metres } from '@/lib/admin/geo';
import { photoInfo, photoProblem } from '@/lib/admin/images';
import { cleanEmail, cleanId, cleanPlaceId, cleanText, mosqueEdit, optionalText, type MosqueEdit } from '@/lib/admin/input';
import { nameVerdict, VERDICT_LABEL } from '@/lib/admin/names';
import { can, INVITE_TTL_MS, INVITES_PER_DAY, isStaffRole, MAX_STAFF, ROLE_LABEL } from '@/lib/admin/roles';
import { adminEnv, logActivity, randomHex, Refused, sha256, staffFor, type Pace, type Staff } from '@/lib/admin/staff';
import type { Permission } from '@/lib/admin/roles';
import { currentUser } from '@/lib/session';

/**
 * Everything the admin panel changes. Each action checks the person again (role read fresh from D1,
 * their pace, a recent sign-in for team and account changes), checks every field, makes the change
 * only if the row is still in the state the page showed, and writes a line to the activity log.
 * Nothing here deletes a mosque: hiding sets mosques.hidden_at, and the API stops serving it.
 */
export type Result = { ok?: string; error?: string; link?: string };

const PANEL = '/[lang]/admin';
const COMMUNITY_LICENCE = { licence: 'CC BY-SA 4.0', licence_url: 'https://creativecommons.org/licenses/by-sa/4.0/' };
const PHOTOS_ORIGIN = 'https://photos.ratilquran.com';
const DUPLICATE_METRES = 50;
const MAX_PENDING_ASKS = 50;

/** Runs `fn` for staff who may, turning refusals and surprises into a message for the page. */
async function guarded(permission: Permission, pace: Pace, fn: (staff: Staff, env: CloudflareEnv) => Promise<Result>): Promise<Result> {
  try {
    const staff = await staffFor(permission, pace);
    const result = await fn(staff, await adminEnv());
    if (result.ok) revalidatePath(PANEL, 'layout');
    return result;
  } catch (e) {
    if (e instanceof Refused) return { error: e.message };
    console.error('admin action failed', e instanceof Error ? e.message : e);
    return { error: 'That didn’t work. Nothing was changed; try again.' };
  }
}

const changed = (r: D1Result) => (r.meta?.changes ?? 0) > 0;

// ---- Mosque requests -------------------------------------------------------------------------------------

type SubmissionRow = { id: string; name: string; notes: string | null; status: string; photo_key: string | null; photo_credit: string | null };

/** Accept a mosque request: it becomes a mosque (source 'community') with its photo, if it had one. */
export async function approveRequest(_prev: Result, form: FormData): Promise<Result> {
  return guarded('requests.decide', 'approval', async (staff, env) => {
    const id = cleanId(form.get('id'));
    if (!id) return { error: 'Unknown request.' };
    const sub = await env.MOSQUES_DB.prepare('SELECT id, name, notes, status, photo_key, photo_credit FROM mosque_submissions WHERE id = ?')
      .bind(id)
      .first<SubmissionRow>();
    if (!sub) return { error: 'Unknown request.' };
    const open = staff.role === 'super_admin' ? ['new', 'escalated'] : ['new'];
    if (!open.includes(sub.status)) return { error: sub.status === 'escalated' ? 'This one was passed to a super admin.' : 'Someone already decided this request.' };

    const edit = mosqueEdit(form);
    if (!edit.ok) return { error: edit.error };
    const m = edit.value;
    const override = form.get('override') === '1' && can(staff.role, 'requests.override');

    // The same name rules as the loaders, on the name as accepted and the sender's notes.
    const verdict = nameVerdict(m.name, sub.notes);
    if (verdict && !override)
      return { error: `Not accepted: the ${VERDICT_LABEL[verdict] ?? verdict}. ${staff.role === 'super_admin' ? 'Tick “Accept anyway” if you checked it.' : 'Pass it to a super admin if it is a Sunni mosque.'}` };
    const near = await duplicatesNear(env, m.lat, m.lng);
    if (near && !override)
      return { error: `Not accepted: “${near.name}” is already ${near.metres} m away. ${staff.role === 'super_admin' ? 'Tick “Accept anyway” if they are different places.' : 'Mark it a duplicate, or pass it to a super admin.'}` };

    const placeId = `community:${id}`;
    const now = Date.now();
    const statements = [
      env.MOSQUES_DB.prepare(
        `INSERT INTO mosques (place_id, name, address, lat, lng, kind, cell, country, google_maps_url, fetched_at, source)
         SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'community' WHERE EXISTS (SELECT 1 FROM mosque_submissions WHERE id = ? AND status IN (${open.map(() => '?').join(', ')}))`,
      ).bind(placeId, m.name, m.address || null, m.lat, m.lng, m.kind, geohash(m.lat, m.lng), m.country || null, `https://maps.google.com/?q=${m.lat},${m.lng}`, now, id, ...open),
    ];

    // The photo: shrunk in the browser from the sender's upload, checked again here.
    let photo: { file: string; width: number; height: number; credit: string } | null = null;
    const file = form.get('photo');
    if (file instanceof File && file.size > 0 && form.get('use_photo') === '1') {
      if (!sub.photo_key) return { error: 'This request came without a photo.' };
      const bytes = new Uint8Array(await file.arrayBuffer());
      const problem = photoProblem(bytes);
      if (problem) return { error: problem };
      const info = photoInfo(bytes)!;
      const credit = cleanText(form.get('photo_credit'), 80) ?? cleanText(sub.photo_credit, 80);
      if (!credit) return { error: 'Give the photo credit (the sender’s name, as they want it shown).' };
      const key = `mosques/community-${id}/1.${info.ext}`;
      await env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: info.type, cacheControl: 'public, max-age=31536000, immutable' } });
      photo = { file: key, width: info.width, height: info.height, credit };
      statements.push(
        env.MOSQUES_DB.prepare(
          `INSERT OR REPLACE INTO mosque_photos (place_id, position, file, width, height, author_name, author_url, fetched_at, url, page_url, licence, licence_url, source)
           SELECT ?, 1, ?, ?, ?, ?, NULL, ?, ?, NULL, ?, ?, 'community' WHERE EXISTS (SELECT 1 FROM mosques WHERE place_id = ?)`,
        ).bind(placeId, key, info.width, info.height, credit, now, `${PHOTOS_ORIGIN}/${key}`, COMMUNITY_LICENCE.licence, COMMUNITY_LICENCE.licence_url, placeId),
      );
    }
    const note = optionalText(form.get('note'), 500) || null;
    statements.push(
      env.MOSQUES_DB.prepare(
        `UPDATE mosque_submissions SET status = 'approved', reviewed_at = ?, review_note = ?, mosque_place_id = ?
         WHERE id = ? AND EXISTS (SELECT 1 FROM mosques WHERE place_id = ?)`,
      ).bind(now, note, placeId, id, placeId),
    );
    const results = await env.MOSQUES_DB.batch(statements);
    if (!changed(results[0])) return { error: 'Someone already decided this request.' };
    await logActivity(staff, 'request.approve', id, { place_id: placeId, mosque: m, photo, override: override && Boolean(verdict || near), verdict, near });
    return { ok: `Accepted. “${m.name}” is on the map within the hour.` };
  });
}

async function duplicatesNear(env: CloudflareEnv, lat: number, lng: number): Promise<{ name: string; metres: number } | null> {
  const cells = new Set<string>();
  for (const dLat of [-0.0006, 0, 0.0006]) for (const dLng of [-0.0009, 0, 0.0009]) cells.add(geohash(lat + dLat, lng + dLng));
  const { results } = await env.MOSQUES_DB.prepare(
    `SELECT name, lat, lng FROM mosques WHERE cell IN (${[...cells].map(() => '?').join(', ')}) AND hidden_at IS NULL`,
  )
    .bind(...cells)
    .all<{ name: string; lat: number; lng: number }>();
  let best: { name: string; metres: number } | null = null;
  for (const r of results) {
    const d = Math.round(metres(lat, lng, r.lat, r.lng));
    if (d <= DUPLICATE_METRES && (!best || d < best.metres)) best = { name: r.name, metres: d };
  }
  return best;
}

/** Reject, mark as a duplicate, or (a manager) pass to a super admin. */
export async function decideRequest(_prev: Result, form: FormData): Promise<Result> {
  return guarded('requests.decide', 'change', async (staff, env) => {
    const id = cleanId(form.get('id'));
    const decision = form.get('decision');
    if (!id || !['rejected', 'duplicate', 'escalated', 'new'].includes(String(decision))) return { error: 'Unknown request.' };
    const note = optionalText(form.get('note'), 500);
    if (note === null) return { error: 'The note is too long (up to 500 characters).' };
    if (decision === 'rejected' && !note) return { error: 'Say why it is rejected (kept for the team, never shown to the sender).' };
    if (decision === 'escalated' && !note) return { error: 'Say what the super admin should check.' };
    // Managers decide new requests; super admins also decide those passed to them, and can reopen a decided one.
    const from =
      decision === 'new' ? (staff.role === 'super_admin' ? ['rejected', 'duplicate'] : []) : staff.role === 'super_admin' ? ['new', 'escalated'] : ['new'];
    if (!from.length) return { error: 'You don’t have access to do that.' };
    const r = await env.MOSQUES_DB.prepare(
      `UPDATE mosque_submissions SET status = ?, reviewed_at = ?, review_note = ? WHERE id = ? AND status IN (${from.map(() => '?').join(', ')})`,
    )
      .bind(decision, Date.now(), note || null, id, ...from)
      .run();
    if (!changed(r)) return { error: 'Someone already decided this request.' };
    await logActivity(staff, `request.${decision === 'new' ? 'reopen' : decision}`, id, { note });
    return { ok: decision === 'escalated' ? 'Passed to a super admin.' : decision === 'new' ? 'Opened again.' : decision === 'duplicate' ? 'Marked as a duplicate.' : 'Rejected.' };
  });
}

// ---- Reports and messages --------------------------------------------------------------------------------

export async function markHandled(_prev: Result, form: FormData): Promise<Result> {
  const table = form.get('table') === 'messages' ? 'messages' : 'reports';
  return guarded(table, 'change', async (staff, env) => {
    const id = cleanId(form.get('id'));
    if (!id) return { error: 'Unknown item.' };
    const reopen = form.get('status') === 'new';
    const note = optionalText(form.get('note'), 500);
    if (note === null) return { error: 'The note is too long (up to 500 characters).' };
    const r = await env.MOSQUES_DB.prepare(
      `UPDATE ${table} SET status = ?, reviewed_at = ?, review_note = COALESCE(?, review_note) WHERE id = ? AND status = ?`,
    )
      .bind(reopen ? 'new' : 'done', Date.now(), note || null, id, reopen ? 'done' : 'new')
      .run();
    if (!changed(r)) return { error: 'Someone already changed this.' };
    await logActivity(staff, `${table === 'messages' ? 'message' : 'report'}.${reopen ? 'reopen' : 'done'}`, id, { note });
    return { ok: reopen ? 'Moved back to new.' : 'Marked as handled.' };
  });
}

// ---- Mosques: hide, show, edit (super admins directly; managers ask) ---------------------------------------

type MosqueNow = MosqueEdit & { place_id: string; hidden_at: number | null };

async function mosqueNow(env: CloudflareEnv, placeId: string): Promise<MosqueNow | null> {
  const row = await env.MOSQUES_DB.prepare('SELECT place_id, name, address, kind, lat, lng, country, hidden_at FROM mosques WHERE place_id = ?')
    .bind(placeId)
    .first<{ place_id: string; name: string; address: string | null; kind: 'mosque' | 'prayer_room'; lat: number; lng: number; country: string | null; hidden_at: number | null }>();
  return row ? { ...row, address: row.address ?? '', country: row.country ?? '' } : null;
}

type Change = { kind: 'hide' | 'show' | 'edit'; reason: string; edit?: MosqueEdit };

function readChange(form: FormData): Change | { error: string } {
  const kind = form.get('op');
  if (kind !== 'hide' && kind !== 'show' && kind !== 'edit') return { error: 'Unknown change.' };
  const reason = cleanText(form.get('reason'), 300);
  if (!reason) return { error: 'Say why (up to 300 characters). It goes in the activity log.' };
  if (kind !== 'edit') return { kind, reason };
  const edit = mosqueEdit(form);
  return edit.ok ? { kind, reason, edit: edit.value } : { error: edit.error };
}

/** Makes the change if the mosque is still as expected. Returns the before/after for the log, or an error. */
async function applyChange(env: CloudflareEnv, staff: Staff, placeId: string, c: Change): Promise<{ error: string } | { before: MosqueNow; after?: MosqueEdit }> {
  const before = await mosqueNow(env, placeId);
  if (!before) return { error: 'That mosque isn’t in the list any more.' };
  const now = Date.now();
  if (c.kind === 'hide') {
    if (before.hidden_at) return { error: 'It is already hidden.' };
    await env.MOSQUES_DB.prepare('UPDATE mosques SET hidden_at = ?, hidden_reason = ?, hidden_by = ? WHERE place_id = ? AND hidden_at IS NULL')
      .bind(now, c.reason, staff.email, placeId)
      .run();
    return { before };
  }
  if (c.kind === 'show') {
    if (!before.hidden_at) return { error: 'It is already shown.' };
    await env.MOSQUES_DB.prepare('UPDATE mosques SET hidden_at = NULL, hidden_reason = NULL, hidden_by = NULL WHERE place_id = ?').bind(placeId).run();
    return { before };
  }
  const e = c.edit!;
  if (metres(before.lat, before.lng, e.lat, e.lng) > 5000) return { error: 'That moves it more than 5 km. Check the latitude and longitude.' };
  await env.MOSQUES_DB.prepare(
    'UPDATE mosques SET name = ?, address = ?, kind = ?, lat = ?, lng = ?, cell = ?, country = ?, edited_at = ?, edited_by = ? WHERE place_id = ?',
  )
    .bind(e.name, e.address || null, e.kind, e.lat, e.lng, geohash(e.lat, e.lng), e.country || null, now, staff.email, placeId)
    .run();
  return { before, after: e };
}

/** One form for both roles: a super admin's change is made at once; a manager's becomes an ask. */
export async function changeMosque(_prev: Result, form: FormData): Promise<Result> {
  return guarded('mosques.propose', 'change', async (staff, env) => {
    const placeId = cleanPlaceId(form.get('place_id'));
    if (!placeId) return { error: 'Unknown mosque.' };
    const c = readChange(form);
    if ('error' in c) return c;

    if (can(staff.role, 'mosques.change')) {
      const r = await applyChange(env, staff, placeId, c);
      if ('error' in r) return r;
      await logActivity(staff, `mosque.${c.kind}`, placeId, { reason: c.reason, before: r.before, after: r.after });
      return { ok: c.kind === 'hide' ? 'Hidden. It leaves the map within the hour.' : c.kind === 'show' ? 'Shown again.' : 'Saved.' };
    }

    // A manager: an ask for a super admin, one open ask per mosque and kind, and not too many at once.
    const exists = await mosqueNow(env, placeId);
    if (!exists) return { error: 'That mosque isn’t in the list any more.' };
    const open = await env.DB.prepare(
      `SELECT SUM(requested_by = ?) AS mine, SUM(place_id = ? AND kind = ?) AS same FROM mosque_change_request WHERE status = 'pending'`,
    )
      .bind(staff.id, placeId, c.kind)
      .first<{ mine: number | null; same: number | null }>();
    if ((open?.same ?? 0) > 0) return { error: 'There is already an open ask like this for this mosque.' };
    if ((open?.mine ?? 0) >= MAX_PENDING_ASKS) return { error: `You have ${MAX_PENDING_ASKS} asks waiting. Wait for a super admin to decide some.` };
    const id = `chg_${randomHex(12)}`;
    await env.DB.prepare(
      'INSERT INTO mosque_change_request (id, place_id, kind, changes, reason, requested_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
      .bind(id, placeId, c.kind, c.edit ? JSON.stringify(c.edit) : null, c.reason, staff.id, Date.now())
      .run();
    await logActivity(staff, `ask.${c.kind}`, placeId, { ask: id, reason: c.reason, edit: c.edit });
    return { ok: 'Sent to a super admin to decide.' };
  });
}

/** A super admin approves or rejects a manager's ask; a manager can withdraw their own. */
export async function decideChange(_prev: Result, form: FormData): Promise<Result> {
  const decision = String(form.get('decision'));
  const permission: Permission = decision === 'withdrawn' ? 'mosques.propose' : 'changes.decide';
  return guarded(permission, 'change', async (staff, env) => {
    const id = cleanId(form.get('id'));
    if (!id || !['approved', 'rejected', 'withdrawn'].includes(decision)) return { error: 'Unknown ask.' };
    const ask = await env.DB.prepare("SELECT * FROM mosque_change_request WHERE id = ? AND status = 'pending'")
      .bind(id)
      .first<{ id: string; place_id: string; kind: Change['kind']; changes: string | null; reason: string; requested_by: string }>();
    if (!ask) return { error: 'Someone already decided this ask.' };
    if (decision === 'withdrawn' && ask.requested_by !== staff.id) return { error: 'You can only withdraw your own asks.' };
    const note = optionalText(form.get('note'), 300);
    if (note === null) return { error: 'The note is too long (up to 300 characters).' };

    let applied: { before: MosqueNow; after?: MosqueEdit } | null = null;
    if (decision === 'approved') {
      let edit: MosqueEdit | undefined;
      if (ask.kind === 'edit') {
        // Checked again, as if typed now.
        const f = new FormData();
        for (const [k, v] of Object.entries(JSON.parse(ask.changes ?? '{}') as Record<string, unknown>)) f.set(k, String(v));
        const e = mosqueEdit(f);
        if (!e.ok) return { error: `The asked edit doesn’t pass the checks: ${e.error}` };
        edit = e.value;
      }
      const claimed = await env.DB.prepare(
        "UPDATE mosque_change_request SET status = 'approved', decided_by = ?, decided_at = ?, note = ? WHERE id = ? AND status = 'pending'",
      )
        .bind(staff.id, Date.now(), note || null, id)
        .run();
      if (!changed(claimed)) return { error: 'Someone already decided this ask.' };
      const r = await applyChange(env, staff, ask.place_id, { kind: ask.kind, reason: ask.reason, edit });
      if ('error' in r) {
        await env.DB.prepare("UPDATE mosque_change_request SET status = 'rejected', note = ? WHERE id = ?").bind(`Couldn’t be made: ${r.error}`, id).run();
        return { error: `Couldn’t be made, so it was closed: ${r.error}` };
      }
      applied = r;
    } else {
      const r = await env.DB.prepare(
        "UPDATE mosque_change_request SET status = ?, decided_by = ?, decided_at = ?, note = ? WHERE id = ? AND status = 'pending'",
      )
        .bind(decision, staff.id, Date.now(), note || null, id)
        .run();
      if (!changed(r)) return { error: 'Someone already decided this ask.' };
    }
    await logActivity(staff, `ask.${decision}`, ask.place_id, { ask: id, kind: ask.kind, note, before: applied?.before, after: applied?.after });
    return { ok: decision === 'approved' ? 'Approved and made.' : decision === 'withdrawn' ? 'Withdrawn.' : 'Rejected.' };
  });
}

// ---- Developer accounts (super admins) --------------------------------------------------------------------

type Target = { id: string; email: string; role: string; banned: number; day_limit: number };

async function developer(env: CloudflareEnv, staff: Staff, form: FormData): Promise<Target | { error: string }> {
  const id = form.get('user_id');
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) return { error: 'Unknown account.' };
  if (id === staff.id) return { error: 'You can’t change your own account here.' };
  const t = await env.DB.prepare('SELECT id, email, role, banned, day_limit FROM "user" WHERE id = ?').bind(id).first<Target>();
  if (!t) return { error: 'Unknown account.' };
  if (isStaffRole(t.role)) return { error: 'This is a staff account. Change it on the Team page.' };
  return t;
}

export async function setBanned(_prev: Result, form: FormData): Promise<Result> {
  return guarded('developers', 'sensitive', async (staff, env) => {
    const t = await developer(env, staff, form);
    if ('error' in t) return t;
    const ban = form.get('ban') === '1';
    const reason = ban ? cleanText(form.get('reason'), 200) : null;
    if (ban && !reason) return { error: 'Say why (shown to them on their dashboard).' };
    const statements = [
      env.DB.prepare('UPDATE "user" SET banned = ?, suspend_reason = ? WHERE id = ?').bind(ban ? 1 : 0, ban ? reason : null, t.id),
    ];
    // A ban also signs them out everywhere.
    if (ban) statements.push(env.DB.prepare('DELETE FROM session WHERE user_id = ?').bind(t.id));
    await env.DB.batch(statements);
    await logActivity(staff, ban ? 'developer.ban' : 'developer.unban', t.id, { email: t.email, reason });
    return { ok: ban ? `${t.email} is banned: signed out, and their keys stop working.` : `${t.email} is no longer banned.` };
  });
}

export async function setDayLimit(_prev: Result, form: FormData): Promise<Result> {
  return guarded('developers', 'sensitive', async (staff, env) => {
    const t = await developer(env, staff, form);
    if ('error' in t) return t;
    const limit = Number(form.get('day_limit'));
    if (!Number.isInteger(limit) || limit < 100 || limit > 1_000_000) return { error: 'The daily limit is a whole number from 100 to 1,000,000.' };
    await env.DB.prepare('UPDATE "user" SET day_limit = ? WHERE id = ?').bind(limit, t.id).run();
    await logActivity(staff, 'developer.limit', t.id, { email: t.email, from: t.day_limit, to: limit });
    return { ok: `Daily limit for ${t.email} is now ${limit.toLocaleString('en-GB')}.` };
  });
}

export async function liftSuspension(_prev: Result, form: FormData): Promise<Result> {
  return guarded('developers', 'sensitive', async (staff, env) => {
    const t = await developer(env, staff, form);
    if ('error' in t) return t;
    await env.DB.prepare('UPDATE "user" SET suspended_until = NULL, suspend_reason = CASE WHEN banned = 1 THEN suspend_reason END WHERE id = ?').bind(t.id).run();
    await logActivity(staff, 'developer.unsuspend', t.id, { email: t.email });
    return { ok: `${t.email} is no longer suspended.` };
  });
}

// ---- Team (super admins) -----------------------------------------------------------------------------------

export async function inviteStaff(_prev: Result, form: FormData): Promise<Result> {
  return guarded('team', 'sensitive', async (staff, env) => {
    const email = cleanEmail(form.get('email'));
    const role = form.get('role');
    if (!email) return { error: 'Give the email address they sign in with (Google or GitHub).' };
    if (role !== 'manager' && role !== 'super_admin') return { error: 'Choose a role.' };
    const now = Date.now();
    const counts = await env.DB.prepare(
      `SELECT
         (SELECT COUNT(*) FROM staff_invite WHERE invited_by = ? AND created_at > ?) AS today,
         (SELECT COUNT(*) FROM "user" WHERE role IN ('manager', 'super_admin')) AS staff,
         (SELECT COUNT(*) FROM staff_invite WHERE used_at IS NULL AND revoked_at IS NULL AND expires_at > ? AND email <> ?) AS pending,
         (SELECT role FROM "user" WHERE lower(email) = ?) AS current`,
    )
      .bind(staff.id, now - 86_400_000, now, email, email)
      .first<{ today: number; staff: number; pending: number; current: string | null }>();
    if ((counts?.today ?? 0) >= INVITES_PER_DAY) return { error: `You can send ${INVITES_PER_DAY} invitations a day. Try again tomorrow.` };
    if ((counts?.staff ?? 0) + (counts?.pending ?? 0) >= MAX_STAFF) return { error: `The team is full (${MAX_STAFF}, counting open invitations).` };
    if (counts?.current === role) return { error: `${email} is already a ${ROLE_LABEL[role].toLowerCase()}.` };

    const token = randomHex(32);
    const id = `inv_${randomHex(12)}`;
    await env.DB.batch([
      // One open invitation per address: a new one replaces the old.
      env.DB.prepare('UPDATE staff_invite SET revoked_at = ? WHERE email = ? AND used_at IS NULL AND revoked_at IS NULL').bind(now, email),
      env.DB.prepare('INSERT INTO staff_invite (id, email, role, token_hash, invited_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(
        id,
        email,
        role,
        await sha256(token),
        staff.id,
        now,
        now + INVITE_TTL_MS,
      ),
    ]);
    await logActivity(staff, 'team.invite', id, { email, role });
    const origin = env.BETTER_AUTH_URL ?? 'https://developers.ratilquran.com';
    const link = `${origin}/admin/join?token=${token}`;
    const sent = await emailInvite(env, email, role, staff, link);
    return sent
      ? { ok: `Invitation emailed to ${email}. The link works once, for 3 days, and only when they sign in with that address. If it doesn’t arrive, send them this link yourself (it isn’t shown again):`, link }
      : { ok: `The email couldn’t be sent, so send this link to ${email} yourself. It works once, for 3 days, and only when they sign in with that address. It isn’t shown again.`, link };
  });
}

/** The invitation email. True when Cloudflare accepted it for sending. */
async function emailInvite(env: CloudflareEnv, to: string, role: 'manager' | 'super_admin', from: Staff, link: string): Promise<boolean> {
  if (!env.EMAIL) return false;
  const mail = inviteEmail({ to, role: ROLE_LABEL[role], fromName: from.name, fromEmail: from.email, link });
  try {
    await env.EMAIL.send({ to, from: { email: 'noreply@ratilquran.com', name: 'Rattil Quran' }, subject: mail.subject, text: mail.text, html: mail.html });
    return true;
  } catch (e) {
    console.error('invite email not sent', (e as { code?: string })?.code ?? 'error');
    return false;
  }
}

export async function revokeInvite(_prev: Result, form: FormData): Promise<Result> {
  return guarded('team', 'sensitive', async (staff, env) => {
    const id = cleanId(form.get('id'));
    if (!id) return { error: 'Unknown invitation.' };
    const r = await env.DB.prepare('UPDATE staff_invite SET revoked_at = ? WHERE id = ? AND used_at IS NULL AND revoked_at IS NULL').bind(Date.now(), id).run();
    if (!changed(r)) return { error: 'It was already used or cancelled.' };
    await logActivity(staff, 'team.revoke', id);
    return { ok: 'Invitation cancelled.' };
  });
}

/** Make someone a manager or super admin, or take them off the staff ('developer'). Never your own role. */
export async function changeRole(_prev: Result, form: FormData): Promise<Result> {
  return guarded('team', 'sensitive', async (staff, env) => {
    const id = form.get('user_id');
    const role = form.get('role');
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) return { error: 'Unknown account.' };
    if (role !== 'manager' && role !== 'super_admin' && role !== 'developer') return { error: 'Choose a role.' };
    if (id === staff.id) return { error: 'You can’t change your own role. Ask another super admin.' };
    const t = await env.DB.prepare('SELECT id, email, role FROM "user" WHERE id = ?').bind(id).first<{ id: string; email: string; role: string }>();
    if (!t || !isStaffRole(t.role)) return { error: 'They aren’t on the staff. Invite them instead.' };
    if (t.role === role) return { error: 'Nothing to change.' };
    // Never leave the panel without a super admin.
    const r = await env.DB.prepare(
      `UPDATE "user" SET role = ? WHERE id = ? AND role = ?
         AND (? = 'super_admin' OR (SELECT COUNT(*) FROM "user" WHERE role = 'super_admin' AND banned = 0 AND id <> ?) >= 1)`,
    )
      .bind(role, id, t.role, role, id)
      .run();
    if (!changed(r)) return { error: 'Not changed: the team needs at least one super admin, or someone changed it first.' };
    await logActivity(staff, role === 'developer' ? 'team.remove' : 'team.role', id, { email: t.email, from: t.role, to: role });
    return { ok: role === 'developer' ? `${t.email} is off the staff. Their account stays as a developer account.` : `${t.email} is now a ${ROLE_LABEL[role].toLowerCase()}.` };
  });
}

// ---- Accepting an invitation (/admin/join) ----------------------------------------------------------------

export async function acceptInvite(_prev: Result, form: FormData): Promise<Result> {
  try {
    const user = await currentUser();
    if (!user) return { error: 'Sign in first.' };
    const token = form.get('token');
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return { error: 'This invitation link isn’t complete. Ask for a new one.' };
    const env = await adminEnv();
    const me = await env.DB.prepare('SELECT id, email, role, banned, email_verified FROM "user" WHERE id = ?')
      .bind(user.id)
      .first<{ id: string; email: string; role: string; banned: number; email_verified: number }>();
    if (!me || me.banned) return { error: 'This account can’t join the staff.' };
    if (!me.email_verified) return { error: 'Your email address isn’t verified with Google or GitHub, so this account can’t join.' };
    const now = Date.now();
    const invite = await env.DB.prepare(
      'SELECT id, email, role, invited_by FROM staff_invite WHERE token_hash = ? AND used_at IS NULL AND revoked_at IS NULL AND expires_at > ?',
    )
      .bind(await sha256(token), now)
      .first<{ id: string; email: string; role: 'manager' | 'super_admin'; invited_by: string }>();
    if (!invite) return { error: 'This invitation was used, cancelled or has expired. Ask for a new one.' };
    if (invite.email !== me.email.toLowerCase())
      return { error: `This invitation is for another email address. Sign out, then sign in with the account for that address.` };
    // The one who invited must still be a super admin.
    const inviter = await env.DB.prepare('SELECT role, banned FROM "user" WHERE id = ?').bind(invite.invited_by).first<{ role: string; banned: number }>();
    if (!inviter || inviter.role !== 'super_admin' || inviter.banned) return { error: 'This invitation is no longer valid. Ask for a new one.' };
    // Never lowers a role: a super admin who opens a manager invitation stays a super admin.
    const role = me.role === 'super_admin' ? 'super_admin' : invite.role;
    const [used] = await env.DB.batch([
      env.DB.prepare('UPDATE staff_invite SET used_at = ?, used_by = ? WHERE id = ? AND used_at IS NULL AND revoked_at IS NULL').bind(now, me.id, invite.id),
      env.DB.prepare(
        "UPDATE \"user\" SET role = ? WHERE id = ? AND banned = 0 AND EXISTS (SELECT 1 FROM staff_invite WHERE id = ? AND used_by = ?)",
      ).bind(role, me.id, invite.id, me.id),
    ]);
    if (!changed(used)) return { error: 'This invitation was just used. Ask for a new one.' };
    await logActivity({ id: me.id, name: user.name, email: me.email, role, signedInAt: now }, 'team.join', invite.id, { role });
    return { ok: `Welcome. You are now a ${ROLE_LABEL[role].toLowerCase()}.` };
  } catch (e) {
    console.error('accept invite failed', e instanceof Error ? e.message : e);
    return { error: 'That didn’t work. Try again.' };
  }
}
