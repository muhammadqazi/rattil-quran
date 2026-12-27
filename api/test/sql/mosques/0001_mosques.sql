-- Test copy of rattil-mosques: the tables the API reads, as in production (web/d1/mosques.sql plus
-- the photo columns added later), and fixture rows. Made by a one-off script; cells are real geohashes.
CREATE TABLE mosques (
  place_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  kind TEXT NOT NULL DEFAULT 'mosque',
  cell TEXT NOT NULL,
  country TEXT,
  google_maps_url TEXT,
  fetched_at INTEGER NOT NULL,
  source TEXT NOT NULL DEFAULT 'google'
);
CREATE INDEX mosques_cell ON mosques (cell);
CREATE INDEX mosques_country ON mosques (country);
CREATE INDEX mosques_source ON mosques (source);
CREATE TABLE mosque_photos (
  place_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  file TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  author_name TEXT,
  author_url TEXT,
  fetched_at INTEGER NOT NULL, url TEXT, page_url TEXT, licence TEXT, licence_url TEXT, source TEXT,
  PRIMARY KEY (place_id, position)
);
CREATE TABLE mosque_blocklist (
  place_id TEXT PRIMARY KEY,
  name TEXT,
  reason TEXT NOT NULL,
  added_at INTEGER NOT NULL
);

INSERT INTO mosques (place_id, name, address, lat, lng, kind, cell, country, google_maps_url, fetched_at, source) VALUES
('osm:way/1001', 'Near Mosque', '1 North St', 51.511697, -0.1276, 'mosque', 'gcpvj1', 'GB', NULL, 1760000000000, 'osm'),
('overture:00000000-0000-4000-8000-000000000002', 'Middle Masjid', NULL, 51.5072, -0.09148, 'mosque', 'gcpvjb', 'GB', NULL, 1760000000000, 'overture'),
('wikidata:Q1003', 'Far Mosque', '3 South Rd', 51.46673, -0.1276, 'mosque', 'gcpuv1', 'GB', NULL, 1760000000000, 'wikidata'),
('osm:node/1004', 'Station Prayer Room', NULL, 51.5072, -0.14205, 'prayer_room', 'gcpvhb', 'GB', NULL, 1760000000000, 'osm'),
('ChIJgoogle0000000001', 'Google Mosque', 'From Google', 51.5081, -0.1276, 'mosque', 'gcpvj0', 'GB', NULL, 1760000000000, 'google'),
('osm:node/1006', 'Google Under Another Id', NULL, 51.509, -0.1276, 'mosque', 'gcpvj0', 'GB', NULL, 1760000000000, 'google'),
('osm:node/1005', 'Blocked Place', NULL, 51.50855, -0.1276, 'mosque', 'gcpvj0', 'GB', NULL, 1760000000000, 'osm'),
('osm:node/2001', 'East Across', NULL, 52.5145, -1.8893, 'mosque', 'gcqdtp', 'GB', NULL, 1760000000000, 'osm'),
('osm:node/2002', 'Corner Across', NULL, 52.5149, -1.8893, 'mosque', 'gcqdv0', 'GB', NULL, 1760000000000, 'osm'),
('osm:node/2003', 'North Across', NULL, 52.5149, -1.8897, 'mosque', 'gcqdub', 'GB', NULL, 1760000000000, 'osm'),
('wikidata:Q111491238', 'Tromsø Mosque', NULL, 69.654139, 18.959889, 'mosque', 'ukmkr2', 'NO', NULL, 1760000000000, 'wikidata'),
('osm:node/3002', 'Ten km East', NULL, 69.654139, 19.2186, 'mosque', 'ukmsm2', 'NO', NULL, 1760000000000, 'osm'),
('osm:node/3003', 'Sixteen km East', NULL, 69.654139, 19.3732, 'mosque', 'ukmu2b', 'NO', NULL, 1760000000000, 'osm'),
('osm:node/4001', 'West of 180', NULL, -16.5, 179.995, 'mosque', 'rvpfpu', 'FJ', NULL, 1760000000000, 'osm'),
('osm:node/4002', 'East of 180', NULL, -16.5, -179.995, 'mosque', '2j040h', 'FJ', NULL, 1760000000000, 'osm'),
('osm:node/5001', 'Pole Mosque', NULL, 89.995, 45, 'mosque', 'vpbpbp', NULL, NULL, 1760000000000, 'osm');

-- The near mosque has two photos (only the first is served); the middle one only a Google photo (never served).
INSERT INTO mosque_photos (place_id, position, file, width, height, author_name, author_url, fetched_at, url, page_url, licence, licence_url, source) VALUES
('osm:way/1001', 1, 'mosques/osm-way-1001/1.webp', 800, 600, 'Author osm-way-1001', NULL, 1760000000000, 'https://photos.ratilquran.com/mosques/osm-way-1001/1.webp', 'https://commons.wikimedia.org/wiki/File:osm-way-1001.jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'commons'),
('osm:way/1001', 2, 'mosques/osm-way-1001/2.webp', 800, 600, 'Author osm-way-1001', NULL, 1760000000000, 'https://photos.ratilquran.com/mosques/osm-way-1001/2.webp', 'https://commons.wikimedia.org/wiki/File:osm-way-1001.jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'commons'),
('overture:00000000-0000-4000-8000-000000000002', 1, 'mosques/overture-2/1.webp', 800, 600, 'Author overture-2', NULL, 1760000000000, 'https://photos.ratilquran.com/mosques/overture-2/1.webp', 'https://commons.wikimedia.org/wiki/File:overture-2.jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'google'),
('ChIJgoogle0000000001', 1, 'mosques/google-1/1.webp', 800, 600, 'Author google-1', NULL, 1760000000000, 'https://photos.ratilquran.com/mosques/google-1/1.webp', 'https://commons.wikimedia.org/wiki/File:google-1.jpg', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'google');

-- Still in mosques (as if a loader missed it), but on the block list: never served.
INSERT INTO mosque_blocklist (place_id, name, reason, added_at) VALUES ('osm:node/1005', 'Blocked Place', 'shia', 1760000000000);
