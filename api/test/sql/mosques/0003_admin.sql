-- rattil-mosques: what the admin panel (developers.ratilquran.com/admin) needs on the mosques table.
-- Run once:  npx wrangler d1 execute rattil-mosques --remote --file d1/admin.sql
--
-- Hiding keeps the row (and any photo); the API, the app and the website just stop showing it.
-- An edit by staff is kept when a loader runs again (web/scripts/mosques-common.mjs skips edited rows).
ALTER TABLE mosques ADD COLUMN hidden_at INTEGER;      -- ms; NULL = shown
ALTER TABLE mosques ADD COLUMN hidden_reason TEXT;
ALTER TABLE mosques ADD COLUMN hidden_by TEXT;         -- staff email
ALTER TABLE mosques ADD COLUMN edited_at INTEGER;      -- ms; set when staff change name, address, kind or place
ALTER TABLE mosques ADD COLUMN edited_by TEXT;         -- staff email
CREATE INDEX IF NOT EXISTS mosques_hidden ON mosques (hidden_at) WHERE hidden_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS mosques_edited ON mosques (edited_at) WHERE edited_at IS NOT NULL;
