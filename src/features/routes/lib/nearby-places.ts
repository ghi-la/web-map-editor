import type { Map as MlMap } from 'maplibre-gl';
import { OMT_SOURCE } from '@/config/poi-categories';
import type { LngLat } from '@/stores/project';

/** A named place of the basemap (POI, peak, village…) that can name a waypoint. */
export type Place = { name: string; kind: string; lngLat: LngLat };
export type NearbyPlace = Place & { distance: number };

/** Basemap layers whose named points make sensible waypoint names. */
const SOURCE_LAYERS = ['poi', 'mountain_peak', 'place'];

/** Farthest place that still names a waypoint automatically (meters). */
export const AUTO_NAME_RADIUS = 300;
/** Farthest place offered as a suggestion (meters). */
export const SUGGEST_RADIUS = 3000;

/** Great-circle distance in meters (haversine). */
export function distanceMeters(a: LngLat, b: LngLat): number {
  const toRad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toRad;
  const dLng = (b[0] - a[0]) * toRad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Named points of the loaded basemap tiles (deduplicated: tiles overlap at their borders). */
export function placesOnMap(map: MlMap): Place[] {
  if (!map.getSource(OMT_SOURCE)) return [];
  const seen = new Map<string, Place>();
  for (const sourceLayer of SOURCE_LAYERS) {
    for (const f of map.querySourceFeatures(OMT_SOURCE, { sourceLayer })) {
      if (f.geometry.type !== 'Point') continue;
      const p = f.properties ?? {};
      const name = p['name:latin'] ?? p.name;
      if (typeof name !== 'string' || !name.trim()) continue;
      const [lng, lat] = f.geometry.coordinates;
      const key = `${name}|${lng.toFixed(5)}|${lat.toFixed(5)}`;
      if (seen.has(key)) continue;
      const kind = String(p.subclass ?? p.class ?? sourceLayer);
      seen.set(key, { name: name.trim(), kind, lngLat: [lng, lat] });
    }
  }
  return [...seen.values()];
}

/**
 * Places within `radius` of `at`, nearest first; a name appears once (its nearest occurrence:
 * a building may be both a POI and a place, or repeated across tiles).
 */
export function nearbyPlaces(
  places: Place[],
  at: LngLat,
  radius = SUGGEST_RADIUS,
  limit = 30,
): NearbyPlace[] {
  const best = new Map<string, NearbyPlace>();
  for (const p of places) {
    const distance = distanceMeters(at, p.lngLat);
    if (distance > radius) continue;
    const prev = best.get(p.name);
    if (!prev || distance < prev.distance) best.set(p.name, { ...p, distance });
  }
  return [...best.values()].sort((a, b) => a.distance - b.distance).slice(0, limit);
}

/** Automatic waypoint name: the nearest named place, if close enough. */
export const autoName = (places: Place[], at: LngLat): string | undefined =>
  nearbyPlaces(places, at, AUTO_NAME_RADIUS, 1)[0]?.name;
