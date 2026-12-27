/**
 * Who may do what in the admin panel (/admin). Staff are accounts whose user.role is one of these;
 * every other account ('developer') can't open the panel at all.
 *
 * - super_admin: everything, including inviting staff, changing roles and deciding managers' requests.
 * - manager: reads messages and reports, accepts mosque requests, and asks for a mosque to be hidden,
 *   shown again or edited. A super admin decides those asks; a manager never changes a mosque directly.
 */
export const STAFF_ROLES = ['super_admin', 'manager'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export const ROLE_LABEL: Record<StaffRole, string> = { super_admin: 'Super admin', manager: 'Manager' };

export function isStaffRole(role: unknown): role is StaffRole {
  return typeof role === 'string' && (STAFF_ROLES as readonly string[]).includes(role);
}

export type Permission =
  | 'overview'
  | 'messages' // read contact messages and mark them handled
  | 'reports' // read problem reports and mark them handled
  | 'requests.decide' // accept, reject or pass on mosque requests
  | 'requests.override' // accept a request the checks flagged (name rules, a mosque already there)
  | 'mosques.view'
  | 'mosques.propose' // ask for a hide, show or edit
  | 'mosques.change' // hide, show and edit directly
  | 'changes.decide' // decide managers' asks
  | 'developers' // see developer accounts, ban them, change their daily limit
  | 'team' // invite staff, change roles, remove staff
  | 'activity'; // the full activity log

const MANAGER: readonly Permission[] = ['overview', 'messages', 'reports', 'requests.decide', 'mosques.view', 'mosques.propose'];

export function can(role: StaffRole, permission: Permission): boolean {
  return role === 'super_admin' || MANAGER.includes(permission);
}

/**
 * How many changes one person may make, so a stolen session or a careless script can't do much harm.
 * Counted from their own lines in staff_activity.
 */
export const PACE: Record<StaffRole, { perMinute: number; perHour: number; approvalsPerDay: number }> = {
  super_admin: { perMinute: 30, perHour: 400, approvalsPerDay: 300 },
  manager: { perMinute: 12, perHour: 150, approvalsPerDay: 60 },
};

/** Inviting staff, changing roles and banning developers need a sign-in from the last 12 hours. */
export const FRESH_SIGN_IN_MS = 12 * 60 * 60 * 1000;
/** An invitation link works for 3 days. */
export const INVITE_TTL_MS = 3 * 24 * 60 * 60 * 1000;
/** Invitations a super admin may send in a day, and the most staff the panel allows. */
export const INVITES_PER_DAY = 10;
export const MAX_STAFF = 25;
