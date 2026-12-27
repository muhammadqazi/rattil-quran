-- Mosques near readers, from Google Places, kept and refreshed monthly (app/api/mosques/route.ts).
-- An area is a geohash cell of 6 characters (about 1.2 km by 0.6 km).
DROP TABLE IF EXISTS mosques;
DROP TABLE IF EXISTS mosque_cells;
DROP TABLE IF EXISTS mosque_blocklist;

-- One row per mosque.
CREATE TABLE mosques (
  place_id TEXT PRIMARY KEY,          -- Google's permanent ID for the place
  name TEXT NOT NULL,                 -- as shown on Google
  address TEXT,                       -- as shown on Google
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  kind TEXT NOT NULL DEFAULT 'mosque', -- 'mosque' or 'prayer_room'
  cell TEXT NOT NULL,                 -- the map square it sits in
  country TEXT,                       -- ISO code, e.g. GB
  google_maps_url TEXT,               -- opens it in Google Maps
  fetched_at INTEGER NOT NULL,        -- when we last got it (ms)
  source TEXT NOT NULL DEFAULT 'google' -- 'google', or 'osm' (place_id then 'osm:node/123'; credit OpenStreetMap)
);
CREATE INDEX mosques_cell ON mosques (cell);
CREATE INDEX mosques_country ON mosques (country);
CREATE INDEX mosques_source ON mosques (source);

-- Up to 3 photos per mosque, kept in R2.
CREATE TABLE IF NOT EXISTS mosque_photos (
  place_id TEXT NOT NULL,
  position INTEGER NOT NULL,          -- 1 to 3, the order shown
  file TEXT NOT NULL,                 -- where the image is in R2
  width INTEGER,
  height INTEGER,
  author_name TEXT,                   -- must be shown under the photo
  author_url TEXT,                    -- the photographer's Google profile, also shown
  fetched_at INTEGER NOT NULL,
  PRIMARY KEY (place_id, position)
);

-- The map squares already searched.
CREATE TABLE mosque_cells (
  cell TEXT PRIMARY KEY,
  found INTEGER NOT NULL DEFAULT 0,   -- how many places Google returned
  fetched_at INTEGER NOT NULL
);

-- Places we never show, and why.
CREATE TABLE mosque_blocklist (
  place_id TEXT PRIMARY KEY,
  name TEXT,
  reason TEXT NOT NULL,               -- 'shia', 'ahmadiyya', 'not_a_mosque'
  added_at INTEGER NOT NULL
);

-- The spending guard: calls to Google each day and their estimated cost.
CREATE TABLE IF NOT EXISTS google_usage (
  day TEXT PRIMARY KEY,               -- YYYY-MM-DD
  searches INTEGER NOT NULL DEFAULT 0,
  photos INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL NOT NULL DEFAULT 0
);
