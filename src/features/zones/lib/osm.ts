import type { Map as MlMap, PointLike } from 'maplibre-gl';
import type { MultiPolygon, Polygon } from 'geojson';
import { area } from '@turf/area';
import { booleanPointInPolygon } from '@turf/boolean-point-in-polygon';
import { featureCollection, polygon } from '@turf/helpers';
import { union } from '@turf/union';
import { OMT_SOURCE } from '@/config/poi-categories';

/** Vector-tile layers whose polygons can be highlighted, in order of preference. */
const AREA_LAYERS = ['building', 'transportation', 'park', 'landcover', 'landuse'] as const;
/** Below this zoom OpenMapTiles merges buildings into blobs: not usable as footprints. */
export const MIN_BUILDING_ZOOM = 15;

export type AreaHit = {
  sourceLayer: string;
  id: string | number | undefined;
  name?: string;
  /** The (tile-clipped) part under the pointer: instant preview. */
  part: Polygon;
};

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

/** Best area under the pointer: a building if any, otherwise the smallest square/park/area. */
export function areaAt(map: MlMap, point: PointLike): AreaHit | null {
  const { lng, lat } = map.unproject(point);
  const hits: (AreaHit & { rank: number; size: number })[] = [];
  for (const f of map.queryRenderedFeatures(point)) {
    if (f.source !== OMT_SOURCE || !f.sourceLayer) continue;
    const rank = AREA_LAYERS.indexOf(f.sourceLayer as (typeof AREA_LAYERS)[number]);
    if (rank < 0) continue;
    if (f.sourceLayer === 'building' && map.getZoom() < MIN_BUILDING_ZOOM) continue;
    const part = partContaining(f.geometry, [lng, lat]);
    if (!part) continue;
    const name = typeof f.properties?.name === 'string' ? f.properties.name : undefined;
    hits.push({
      sourceLayer: f.sourceLayer,
      id: f.id,
      name,
      part,
      rank: rank === 0 ? 0 : 1,
      size: area(part),
    });
  }
  hits.sort((a, b) => a.rank - b.rank || a.size - b.size);
  const best = hits[0];
  return best
    ? { sourceLayer: best.sourceLayer, id: best.id, name: best.name, part: best.part }
    : null;
}

/**
 * Full geometry of the feature: tiles clip polygons at their borders, so join every loaded
 * piece of the same feature. Falls back to the visible part.
 */
export function fullGeometry(map: MlMap, hit: AreaHit): Polygon | MultiPolygon {
  if (hit.id === undefined) return hit.part;
  const pieces = map
    .querySourceFeatures(OMT_SOURCE, {
      sourceLayer: hit.sourceLayer,
      filter: ['==', ['id'], hit.id],
    })
    .flatMap((f) =>
      f.geometry.type === 'Polygon'
        ? [f.geometry.coordinates]
        : f.geometry.type === 'MultiPolygon'
          ? f.geometry.coordinates
          : [],
    );
  if (pieces.length <= 1) return hit.part;
  try {
    const merged = union(featureCollection(pieces.map((c) => polygon(c))));
    return merged?.geometry ?? hit.part;
  } catch {
    return hit.part;
  }
}
