import { nearestPointOnLine } from '@turf/nearest-point-on-line';
import type { LineString } from 'geojson';
import type { LngLat, Route } from '@/stores/project';
import { joinLegs } from './route-ops';

/**
 * Pure editing operations on snapped routes. Each returns the updated route plus the indices of
 * the legs that must be (re)computed by the routing service. New/changed legs get a straight
 * placeholder so the route stays drawable while routing is in flight.
 */
export type WaypointEdit = { route: Route; dirty: number[] };

export const straightLeg = (a: LngLat, b: LngLat): LineString => ({
  type: 'LineString',
  coordinates: [a, b],
});

const sameLngLat = (a: readonly number[], b: readonly number[]) =>
  Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;

type Names = (string | null)[];

/** Custom names aligned with the waypoints (null = automatic). */
export const waypointNamesOf = (route: Route): Names =>
  (route.waypoints ?? []).map((_, i) => route.waypointNames?.[i] ?? null);

function finalize(
  route: Route,
  waypoints: LngLat[],
  legs: LineString[],
  failed: number[],
  names: Names = waypointNamesOf(route),
): Route {
  return {
    ...route,
    waypoints,
    waypointNames: names.some((n) => n) ? names : undefined,
    legs,
    failedLegs: failed.length ? [...new Set(failed)].sort((a, b) => a - b) : undefined,
    geometry: joinLegs(legs),
  };
}

/** Make sure legs are consistent with waypoints (n-1 legs); missing ones become placeholders. */
export function normalizeLegs(route: Route): WaypointEdit {
  const wps = route.waypoints ?? [];
  const legs = route.legs ?? [];
  if (wps.length < 2 || legs.length === wps.length - 1) return { route, dirty: [] };
  const fixed = wps.slice(0, -1).map((a, i) => straightLeg(a, wps[i + 1]));
  return { route: finalize(route, wps, fixed, []), dirty: fixed.map((_, i) => i) };
}

export function appendWaypoint(route: Route, p: LngLat): WaypointEdit {
  const wps = [...(route.waypoints ?? []), p];
  const legs = [...(route.legs ?? [])];
  const dirty: number[] = [];
  if (wps.length >= 2) {
    legs.push(straightLeg(wps[wps.length - 2], p));
    dirty.push(legs.length - 1);
  }
  const names = [...waypointNamesOf(route), null];
  return { route: finalize(route, wps, legs, route.failedLegs ?? [], names), dirty };
}

/** Insert a waypoint inside leg `legIndex` (between waypoints legIndex and legIndex+1). */
export function insertWaypoint(route: Route, legIndex: number, p: LngLat): WaypointEdit {
  const wps = [...(route.waypoints ?? [])];
  const legs = [...(route.legs ?? [])];
  wps.splice(legIndex + 1, 0, p);
  legs.splice(legIndex, 1, straightLeg(wps[legIndex], p), straightLeg(p, wps[legIndex + 2]));
  const failed = (route.failedLegs ?? [])
    .filter((i) => i !== legIndex)
    .map((i) => (i > legIndex ? i + 1 : i));
  const names = waypointNamesOf(route);
  names.splice(legIndex + 1, 0, null);
  return { route: finalize(route, wps, legs, failed, names), dirty: [legIndex, legIndex + 1] };
}

export function moveWaypoint(route: Route, index: number, p: LngLat): WaypointEdit {
  const wps = [...(route.waypoints ?? [])];
  const legs = [...(route.legs ?? [])];
  wps[index] = p;
  const dirty: number[] = [];
  if (index > 0) {
    legs[index - 1] = straightLeg(wps[index - 1], p);
    dirty.push(index - 1);
  }
  if (index < wps.length - 1) {
    legs[index] = straightLeg(p, wps[index + 1]);
    dirty.push(index);
  }
  const failed = (route.failedLegs ?? []).filter((i) => !dirty.includes(i));
  // A name picked for the old spot would be wrong elsewhere: go back to the automatic one.
  const names = waypointNamesOf(route);
  names[index] = null;
  return { route: finalize(route, wps, legs, failed, names), dirty };
}

/** Remove a waypoint; returns null when fewer than 2 would remain (delete the route instead). */
export function removeWaypoint(route: Route, index: number): WaypointEdit | null {
  const wps = [...(route.waypoints ?? [])];
  if (wps.length <= 2) return null;
  const legs = [...(route.legs ?? [])];
  const names = waypointNamesOf(route);
  wps.splice(index, 1);
  names.splice(index, 1);
  let dirty: number[] = [];
  let failed = route.failedLegs ?? [];
  if (index === 0) {
    legs.splice(0, 1);
    failed = failed.filter((i) => i !== 0).map((i) => i - 1);
  } else if (index === wps.length) {
    legs.splice(legs.length - 1, 1);
    failed = failed.filter((i) => i !== legs.length);
  } else {
    // Legs index-1 and index merge into one.
    legs.splice(index - 1, 2, straightLeg(wps[index - 1], wps[index]));
    failed = failed
      .filter((i) => i !== index - 1 && i !== index)
      .map((i) => (i > index ? i - 1 : i));
    dirty = [index - 1];
  }
  return { route: finalize(route, wps, legs, failed, names), dirty };
}

/**
 * Move waypoint `from` to position `to` (index in the resulting list). Legs between waypoints
 * that stay consecutive in the same direction are kept; the others become placeholders.
 */
export function reorderWaypoint(route: Route, from: number, to: number): WaypointEdit {
  const n = route.waypoints?.length ?? 0;
  if (from === to || from < 0 || to < 0 || from >= n || to >= n) return { route, dirty: [] };
  const order = [...Array(n).keys()];
  order.splice(to, 0, ...order.splice(from, 1));
  const old = route.waypoints ?? [];
  const oldLegs = route.legs ?? [];
  const oldNames = waypointNamesOf(route);
  const oldFailed = new Set(route.failedLegs ?? []);
  const wps = order.map((i) => old[i]);
  const legs: LineString[] = [];
  const dirty: number[] = [];
  const failed: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const a = order[i];
    if (order[i + 1] === a + 1 && oldLegs[a]) {
      legs.push(oldLegs[a]);
      if (oldFailed.has(a)) failed.push(i);
    } else {
      legs.push(straightLeg(wps[i], wps[i + 1]));
      dirty.push(i);
    }
  }
  const names = order.map((i) => oldNames[i]);
  return { route: finalize(route, wps, legs, failed, names), dirty };
}

/** Give waypoint `index` a custom name; null/empty goes back to the automatic name. */
export function renameWaypoint(route: Route, index: number, name: string | null): Route {
  const names = waypointNamesOf(route);
  if (index < 0 || index >= names.length) return route;
  names[index] = name?.trim() || null;
  return { ...route, waypointNames: names.some((x) => x) ? names : undefined };
}

/** Which leg of the route is closest to a point (to insert a waypoint where the user grabbed). */
export function legIndexAt(route: Route, p: LngLat): number {
  const legs = route.legs ?? [];
  let best = 0;
  let bestDist = Infinity;
  legs.forEach((leg, i) => {
    const d = nearestPointOnLine(leg, p).properties.dist ?? Infinity;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

/** Apply a routing result to the leg between a and b, if it still exists (edits may race). */
export function applyLegResult(
  route: Route,
  a: LngLat,
  b: LngLat,
  result: LineString | null,
): Route | null {
  const wps = route.waypoints ?? [];
  const legs = route.legs ?? [];
  const i = wps.findIndex(
    (w, j) => j < wps.length - 1 && sameLngLat(w, a) && sameLngLat(wps[j + 1], b),
  );
  if (i < 0 || !legs[i]) return null;
  const leg = result ? markRouted(result) : straightLeg(a, b);
  const wasFailed = (route.failedLegs ?? []).includes(i);
  if (
    JSON.stringify(leg.coordinates) === JSON.stringify(legs[i].coordinates) &&
    wasFailed === !result
  ) {
    return null; // nothing changed
  }
  const next = [...legs];
  next[i] = leg;
  const failed = (route.failedLegs ?? []).filter((x) => x !== i);
  if (!result) failed.push(i);
  return finalize(route, wps, next, failed);
}

/**
 * A routed leg may legitimately be a straight 2-point line; add its midpoint so it is never
 * mistaken for an unrouted placeholder (same shape, one more vertex).
 */
function markRouted(leg: LineString): LineString {
  if (leg.coordinates.length !== 2) return leg;
  const [a, b] = leg.coordinates;
  return { ...leg, coordinates: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b] };
}

/** A straight 2-point leg that has not been marked failed still needs routing. */
export function unroutedLegs(route: Route): number[] {
  const failed = new Set(route.failedLegs ?? []);
  return (route.legs ?? []).flatMap((l, i) =>
    l.coordinates.length === 2 && !failed.has(i) ? [i] : [],
  );
}
