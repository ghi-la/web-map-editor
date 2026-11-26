import type { Map as MlMap, PointLike } from 'maplibre-gl';
import { booleanPointInPolygon } from '@turf/boolean-point-in-polygon';
import type { MultiPolygon, Polygon } from 'geojson';

export const OSM_KIND_KEYS = [
  'building',
  'square',
  'park',
  'leisure',
  'amenity',
  'attraction',
  'landuse',
  'district',
  'natural',
  'other',
] as const;
export type OsmKindKey = (typeof OSM_KIND_KEYS)[number];

/** Map a "key=value" tag to a translatable category. */
export function kindKey(kind: string): OsmKindKey {
  const [key, value] = kind.split('=');
  if (key === 'building') return 'building';
  if (
    (key === 'place' && value === 'square') ||
    key === 'area:highway' ||
    (key === 'highway' && value === 'pedestrian')
  )
    return 'square';
  if (key === 'leisure') return value === 'park' || value === 'garden' ? 'park' : 'leisure';
  if (key === 'amenity') return 'amenity';
  if (key === 'tourism' || key === 'historic' || key === 'man_made') return 'attraction';
  if (key === 'landuse') return 'landuse';
  if (key === 'place') return 'district';
  if (key === 'natural') return 'natural';
  return 'other';
}

export function formatArea(m2: number, locale = 'it'): string {
  const nf = (n: number, d = 0) => n.toLocaleString(locale, { maximumFractionDigits: d });
  if (m2 < 10_000) return `${nf(m2)} m²`;
  if (m2 < 1_000_000) return `${nf(m2 / 10_000, 1)} ha`;
  return `${nf(m2 / 1_000_000, 2)} km²`;
}

/**
 * Building footprint under the pointer, straight from the vector tiles. Instant but possibly
 * clipped at tile borders: used as a preview and as a fallback when Overpass is unavailable.
 */
export function tileFootprintAt(map: MlMap, point: PointLike): Polygon | MultiPolygon | null {
  // Below z15 OpenMapTiles merges buildings into large blobs: not a usable footprint.
  if (map.getZoom() < 15) return null;
  const { lng, lat } = map.unproject(point);
  for (const f of map.queryRenderedFeatures(point)) {
    if (f.sourceLayer !== 'building') continue;
    const part = partContaining(f.geometry, [lng, lat]);
    if (part) return part;
  }
  return null;
}

/** The polygon (or polygon part) that contains the point. */
export function partContaining(geometry: GeoJSON.Geometry, pt: [number, number]): Polygon | null {
  const polys: Polygon[] =
    geometry.type === 'Polygon'
      ? [geometry]
      : geometry.type === 'MultiPolygon'
        ? geometry.coordinates.map((coordinates) => ({ type: 'Polygon', coordinates }))
        : [];
  return polys.find((p) => booleanPointInPolygon(pt, p)) ?? null;
}
