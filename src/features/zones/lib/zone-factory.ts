import { simplify } from '@turf/simplify';
import type { MultiPolygon, Polygon } from 'geojson';
import { DEFAULT_ZONE_LABEL, DEFAULT_ZONE_STYLE, PALETTE, type Zone } from '@/stores/project';
import { createId } from '@/utils/id';

/** Pick a different (but stable) color for each new zone. */
export function nextZoneColor(existingZones: number): string {
  return PALETTE[existingZones % 8];
}

export function createZone(params: {
  geometry: Polygon | MultiPolygon;
  origin: Zone['origin'];
  color?: string;
  name?: string;
  osmRef?: Zone['osmRef'];
  /** Simplification tolerance in degrees (used for freehand). */
  simplifyTolerance?: number;
}): Zone {
  let geometry = params.geometry;
  if (params.simplifyTolerance && geometry.type === 'Polygon') {
    geometry = simplify(geometry, { tolerance: params.simplifyTolerance, highQuality: true });
  }
  const color = params.color ?? DEFAULT_ZONE_STYLE.fillColor;
  return {
    id: createId('zone'),
    type: 'zone',
    name: params.name,
    visible: true,
    locked: false,
    origin: params.origin,
    osmRef: params.osmRef,
    geometry,
    style: { ...DEFAULT_ZONE_STYLE, fillColor: color, strokeColor: color },
    label: { ...DEFAULT_ZONE_LABEL },
  };
}

/** After a vertex edit, a generated shape becomes a plain polygon. */
export function applyZoneEdit(zone: Zone, geometry: Polygon): Zone {
  return {
    ...zone,
    geometry,
    origin: 'polygon',
    osmRef: zone.origin === 'osm' ? undefined : zone.osmRef,
  };
}
