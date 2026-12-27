-- The admin panel (/admin): staff roles, invitations, changes a manager asks for, and the activity log.
-- Staff are ordinary accounts whose user.role is 'manager' or 'super_admin' (everyone else is 'developer').
-- A role is only ever given by an invitation (below) or set by hand in D1; the sign-in flow can't set it.

-- An invitation to join the staff. The link carries a random token; only its SHA-256 is kept here.
-- It works once, before it expires, and only for an account signed in with this (verified) email.
CREATE TABLE staff_invite (
  id TEXT PRIMARY KEY,                -- 'inv_' + random hex
  email TEXT NOT NULL,                -- lower case
  role TEXT NOT NULL CHECK (role IN ('manager', 'super_admin')),
  token_hash TEXT NOT NULL UNIQUE,
  invited_by TEXT NOT NULL,           -- user.id
  created_at INTEGER NOT NULL,        -- ms
  expires_at INTEGER NOT NULL,        -- ms
  used_at INTEGER,
  used_by TEXT,
  revoked_at INTEGER
);
CREATE INDEX staff_invite_email ON staff_invite (email);

-- A manager can't hide, show or edit a mosque; they ask, and a super admin decides.
CREATE TABLE mosque_change_request (
  id TEXT PRIMARY KEY,                -- 'chg_' + random hex
  place_id TEXT NOT NULL,             -- rattil-mosques.mosques
  kind TEXT NOT NULL CHECK (kind IN ('hide', 'show', 'edit')),
  changes TEXT,                       -- JSON of the new values, for 'edit'
  reason TEXT NOT NULL,
  requested_by TEXT NOT NULL,         -- user.id
  created_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  decided_by TEXT,
  decided_at INTEGER,
  note TEXT
);
CREATE INDEX mosque_change_request_status ON mosque_change_request (status, created_at);

-- Everything staff do in the panel, newest last. Also how the panel limits each person's pace.
CREATE TABLE staff_activity (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,               -- e.g. 'request.approve', 'mosque.hide', 'team.invite'
  target TEXT,                        -- the row it was about
  detail TEXT,                        -- JSON: before and after, or a note
  created_at INTEGER NOT NULL
);
CREATE INDEX staff_activity_actor ON staff_activity (actor_id, created_at);
CREATE INDEX staff_activity_created ON staff_activity (created_at);
CREATE INDEX staff_activity_target ON staff_activity (target);
