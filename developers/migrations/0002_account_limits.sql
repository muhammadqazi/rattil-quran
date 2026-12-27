-- The daily limit belongs to the account now, shared by all of its keys (up to 3). The minute limit
-- is per network address, kept by the API Worker, so neither limit is a column of api_key any more.

ALTER TABLE user ADD COLUMN day_limit INTEGER NOT NULL DEFAULT 5000;
ALTER TABLE api_key DROP COLUMN minute_limit;
ALTER TABLE api_key DROP COLUMN day_limit;
