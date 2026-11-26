import { clientEnv } from '@/config/env.client';
import { BASEMAPS, type Basemap } from '@/stores/project';

export type SatelliteConfig = { tiles: string; attribution: string; maxzoom: number };

export const SATELLITE: SatelliteConfig | null =
  clientEnv.NEXT_PUBLIC_SATELLITE === 'on'
    ? {
        tiles: clientEnv.NEXT_PUBLIC_SATELLITE_TILES_URL,
        attribution: clientEnv.NEXT_PUBLIC_SATELLITE_ATTRIBUTION,
        maxzoom: clientEnv.NEXT_PUBLIC_SATELLITE_MAXZOOM,
      }
    : null;

/** Basemaps offered in the UI (satellite only when configured). */
export const AVAILABLE_BASEMAPS: Basemap[] = BASEMAPS.filter((b) => b !== 'satellite' || SATELLITE);

/** A project saved with satellite opens on the default basemap when satellite is disabled. */
export function effectiveBasemap(basemap: Basemap): Basemap {
  return basemap === 'satellite' && !SATELLITE ? 'liberty' : basemap;
}

/**
 * Vector style to load. Satellite reuses the "liberty" style for its labels (place and street
 * names, POI sprites and glyphs) and puts the imagery underneath.
 */
export function basemapStyleUrl(basemap: Basemap): string {
  const name = basemap === 'satellite' ? 'liberty' : basemap;
  return clientEnv.NEXT_PUBLIC_BASEMAP_STYLE_URL.replace('{name}', name);
}

export const ATTRIBUTION_TEXT = '© OpenStreetMap contributors · © OpenFreeMap · © OpenMapTiles';

/** Credits to print on exports for the given basemap. */
export function attributionFor(basemap: Basemap): string {
  return effectiveBasemap(basemap) === 'satellite' && SATELLITE
    ? `${SATELLITE.attribution} · ${ATTRIBUTION_TEXT}`
    : ATTRIBUTION_TEXT;
}
