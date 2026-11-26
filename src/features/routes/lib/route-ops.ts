import { length } from '@turf/length';
import { simplify } from '@turf/simplify';
import type { LineString, Position } from 'geojson';
import { PROFILE_SPEED_KMH } from '@/config/routing';
import { DEFAULT_ROUTE_STYLE, type Route, type RouteProfile } from '@/stores/project';
import { createId } from '@/utils/id';

/** Strong, distinguishable colors for routes (they must stand out on the basemap). */
const ROUTE_COLORS = ['#d32f2f', '#1976d2', '#388e3c', '#7b1fa2', '#f57c00', '#c2185b'];
export const nextRouteColor = (existingRoutes: number) =>
  ROUTE_COLORS[existingRoutes % ROUTE_COLORS.length];

export function createRoute(params: {
  mode: Route['mode'];
  geometry: LineString;
  color?: string;
  profile?: RouteProfile;
  waypoints?: Route['waypoints'];
  legs?: LineString[];
  simplifyTolerance?: number;
}): Route {
  let geometry = params.geometry;
  if (params.simplifyTolerance) {
    geometry = simplify(geometry, { tolerance: params.simplifyTolerance, highQuality: true });
  }
  return {
    id: createId('route'),
    type: 'route',
    visible: true,
    locked: false,
    mode: params.mode,
    profile: params.profile,
    waypoints: params.waypoints,
    legs: params.legs,
    geometry,
    style: { ...DEFAULT_ROUTE_STYLE, color: params.color ?? DEFAULT_ROUTE_STYLE.color },
  };
}

const reverseLine = (l: LineString): LineString => ({
  ...l,
  coordinates: l.coordinates.slice().reverse(),
});

/**
 * Reverse the direction of travel. For snapped routes waypoints and legs are reversed too;
 * legs that depend on one-way streets (car) must then be recomputed by the caller.
 */
export function reverseRoute(route: Route): Route {
  const n = route.legs?.length ?? 0;
  return {
    ...route,
    geometry: reverseLine(route.geometry),
    waypoints: route.waypoints?.slice().reverse(),
    waypointNames: route.waypointNames
      ? route.waypoints?.map((_, i) => route.waypointNames?.[i] ?? null).reverse()
      : undefined,
    legs: route.legs?.slice().reverse().map(reverseLine),
    failedLegs: route.failedLegs?.map((i) => n - 1 - i).sort((a, b) => a - b),
  };
}

/** Concatenate legs into one line, dropping the duplicated joint points. */
export function joinLegs(legs: LineString[]): LineString {
  const coords: Position[] = [];
  for (const leg of legs) {
    for (const p of leg.coordinates) {
      const last = coords[coords.length - 1];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) coords.push(p);
    }
  }
  if (coords.length === 1) coords.push(coords[0]);
  return { type: 'LineString', coordinates: coords };
}

export function routeLengthKm(geometry: LineString): number {
  return length({ type: 'Feature', properties: {}, geometry }, { units: 'kilometers' });
}

export function estimateMinutes(km: number, profile: RouteProfile): number {
  return (km / PROFILE_SPEED_KMH[profile]) * 60;
}

export function formatDistance(km: number, locale: string): string {
  return km < 1
    ? `${Math.round(km * 1000).toLocaleString(locale)} m`
    : `${km.toLocaleString(locale, { maximumFractionDigits: km < 10 ? 2 : 1 })} km`;
}

export function formatDuration(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${String(m % 60).padStart(2, '0')}`;
}

/** Bearing in degrees (clockwise from north) of the last segment, for the end arrow. */
export function endBearing(geometry: LineString): number {
  const c = geometry.coordinates;
  const [a, b] = [c[c.length - 2], c[c.length - 1]];
  if (!a || !b) return 0;
  const toRad = Math.PI / 180;
  const y = Math.sin((b[0] - a[0]) * toRad) * Math.cos(b[1] * toRad);
  const x =
    Math.cos(a[1] * toRad) * Math.sin(b[1] * toRad) -
    Math.sin(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.cos((b[0] - a[0]) * toRad);
  return (Math.atan2(y, x) / toRad + 360) % 360;
}
