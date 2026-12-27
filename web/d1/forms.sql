-- What people send through the website's forms (app/form-actions.ts): Add a mosque, Report a problem,
-- Contact. Each row waits with status 'new' for the admin panel (not built yet), which sets status,
-- reviewed_at and review_note. No sender network address is stored.
-- Only adds tables, so it is safe to run again on a database already in use:
--   npx wrangler d1 execute rattil-mosques --local --file d1/forms.sql
-- Times are milliseconds since 1970, like fetched_at in mosques.sql.

-- A mosque or prayer room someone asks us to add. Once approved it becomes a mosques row with
-- source 'community' (mosque_place_id), after the same Sunni name rules as the loaders.
CREATE TABLE IF NOT EXISTS mosque_submissions (
  id TEXT PRIMARY KEY,                -- random UUID
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('mosque', 'prayer_room')),
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  address TEXT,
  country TEXT,                       -- ISO code, e.g. GB
  notes TEXT,
  email TEXT,                         -- only to ask about it; never shown
  photo_key TEXT,                     -- in the private R2 bucket rattil-mosque-uploads
  photo_credit TEXT,                  -- "Photo by", shown with the photo (CC BY-SA 4.0)
  sunni_confirmed INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new', -- 'new', then e.g. 'approved', 'rejected', 'duplicate'
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER,
  review_note TEXT,
  mosque_place_id TEXT                -- the mosques row it became, once approved
);
CREATE INDEX IF NOT EXISTS mosque_submissions_status ON mosque_submissions (status, created_at);
CREATE INDEX IF NOT EXISTS mosque_submissions_created ON mosque_submissions (created_at);

-- A problem with a mosque, the Quran text, prayer times, the app or the website (one table for all).
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  topic TEXT NOT NULL,                -- e.g. 'mosque_closed', 'quran', 'prayer_times' (lib/forms/rules.ts)
  subject_ref TEXT,                   -- the mosque's place_id, or the page path it came from
  page_url TEXT,                      -- the full address of that page
  message TEXT NOT NULL,
  email TEXT,
  urgent INTEGER NOT NULL DEFAULT 0,  -- 1 for Quran text or translation
  status TEXT NOT NULL DEFAULT 'new',
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER,
  review_note TEXT
);
CREATE INDEX IF NOT EXISTS reports_status ON reports (status, urgent, created_at);
CREATE INDEX IF NOT EXISTS reports_created ON reports (created_at);
CREATE INDEX IF NOT EXISTS reports_subject ON reports (subject_ref);

-- Messages from the Contact page (also emailed when the EMAIL binding and CONTACT_TO are set).
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,              -- 'general', 'api', 'partnership', 'press', 'other'
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER,
  review_note TEXT
);
CREATE INDEX IF NOT EXISTS messages_status ON messages (status, created_at);
CREATE INDEX IF NOT EXISTS messages_created ON messages (created_at);
