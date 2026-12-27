-- Test copy of the developers site's migrations/0003_abuse_guard.sql (keep the two the same).
-- The automatic abuse guard (the API Worker's hourly job, api/src/guard.ts).
-- A suspension is temporary: until suspended_until (ms) the account's keys don't work and it can't
-- create new ones; the hourly job lifts it once that time has passed. banned stays the permanent,
-- by-hand switch. suspend_reason is shown to the developer on the dashboard.
ALTER TABLE user ADD COLUMN suspended_until INTEGER;
ALTER TABLE user ADD COLUMN suspend_reason TEXT;

-- What the guard saw and did: 'day_limit' (an account's first refused request of a UTC day, written by
-- the API), 'suspended', 'lifted', 'signup_wave', 'limit_pressure', 'form_flood', 'email'. No network
-- addresses and no searched places, only the account id (when there is one) and counts. Kept 90 days.
CREATE TABLE abuse_event (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  user_id TEXT,
  detail TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX abuse_event_kind ON abuse_event(kind, created_at);
