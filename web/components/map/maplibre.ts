'use client';

import 'maplibre-gl/dist/maplibre-gl.css';

import * as maplibregl from 'maplibre-gl';

/**
 * MapLibre, set up once for every map on the site (Add a mosque, Nearby mosques). Import it from
 * here, not from 'maplibre-gl', and only from components loaded with next/dynamic, so MapLibre
 * stays out of every other page's bundle.
 *
 * MapLibre 6 looks for its worker next to its own module, which Turbopack doesn't output; the worker
 * is copied to public/ by scripts/prepare-static.mjs (before every dev start and build).
 */
maplibregl.setWorkerUrl(`/maplibre-gl-worker.mjs?v=${maplibregl.getVersion()}`);

/** OpenFreeMap: free vector tiles from OpenStreetMap data, no key. Its attribution is always shown. */
export const OPENFREEMAP = 'https://tiles.openfreemap.org/styles';

export { maplibregl };
