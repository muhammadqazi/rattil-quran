-- Mosques from Overture Maps' places (release 2026-09-23.1; CDLA Permissive 2.0 / Apache 2.0, no
-- OpenStreetMap data in it), read straight from Overture's public files with DuckDB. The whole world is
-- read in one pass (it takes as long as one country) and kept on this Mac; the loader picks countries.
--   cd web && mkdir -p .mosques/overture && duckdb < scripts/mosques-overture.sql
-- Then: node scripts/mosques-load-overture.mjs GB DE …
INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';
.print 'Reading Overture places for the whole world (about 15 minutes)…'
COPY (
  SELECT
    id,
    names.primary AS name,
    confidence,
    (bbox.ymin + bbox.ymax) / 2 AS lat,
    (bbox.xmin + bbox.xmax) / 2 AS lng,
    addresses[1].freeform AS street,
    addresses[1].locality AS city,
    addresses[1].region AS region,
    addresses[1].postcode AS postcode,
    addresses[1].country AS country,
    sources[1].dataset AS dataset
  FROM read_parquet('s3://overturemaps-us-west-2/release/2026-09-23.1/theme=places/type=place/*')
  WHERE taxonomy.primary = 'muslim_place_of_worship'
) TO '.mosques/overture/world.json' (FORMAT JSON, ARRAY true);
.print 'Saved .mosques/overture/world.json'
SELECT country, count(*) AS mosques, count(*) FILTER (WHERE confidence >= 0.5) AS confident
FROM read_json('.mosques/overture/world.json')
WHERE country IN ('GB','IE','CA','AU','NZ','DE','FR','NL','BE','SE','NO','DK','ES','IT','AT','CH')
GROUP BY country ORDER BY mosques DESC;
