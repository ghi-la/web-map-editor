import { describe, expect, it } from 'vitest';
import type { LineString } from 'geojson';
import type { LngLat, Route } from '@/stores/project';
import { createRoute } from './route-ops';
import {
  appendWaypoint,
  applyLegResult,
  insertWaypoint,
  legIndexAt,
  moveWaypoint,
  normalizeLegs,
  removeWaypoint,
  renameWaypoint,
  reorderWaypoint,
  unroutedLegs,
} from './waypoints';
import { reverseRoute } from './route-ops';

const routed = (a: LngLat, b: LngLat): LineString => ({
  type: 'LineString',
  coordinates: [a, [(a[0] + b[0]) / 2, a[1] + 0.001], b],
});

function snapped(...wps: LngLat[]): Route {
  const legs = wps.slice(0, -1).map((a, i) => routed(a, wps[i + 1]));
  return {
    ...createRoute({
      mode: 'snapped',
      profile: 'foot',
      geometry: { type: 'LineString', coordinates: wps },
    }),
    waypoints: wps,
    legs,
  };
}

describe('waypoint editing', () => {
  it('appends a waypoint with a placeholder leg', () => {
    const { route, dirty } = appendWaypoint(snapped([0, 0], [1, 0]), [2, 0]);
    expect(route.waypoints).toHaveLength(3);
    expect(route.legs).toHaveLength(2);
    expect(dirty).toEqual([1]);
    expect(route.geometry.coordinates.at(-1)).toEqual([2, 0]);
  });

  it('inserts inside a leg and only dirties the two adjacent legs', () => {
    const r = snapped([0, 0], [1, 0], [2, 0]);
    const { route, dirty } = insertWaypoint(r, 1, [1.5, 0.1]);
    expect(route.waypoints).toEqual([
      [0, 0],
      [1, 0],
      [1.5, 0.1],
      [2, 0],
    ]);
    expect(dirty).toEqual([1, 2]);
    expect(route.legs?.[0]).toBe(r.legs?.[0]); // untouched leg is reused
  });

  it('moves a waypoint and dirties its neighbours', () => {
    expect(moveWaypoint(snapped([0, 0], [1, 0], [2, 0]), 1, [1, 1]).dirty).toEqual([0, 1]);
    expect(moveWaypoint(snapped([0, 0], [1, 0], [2, 0]), 0, [0, 1]).dirty).toEqual([0]);
    expect(moveWaypoint(snapped([0, 0], [1, 0], [2, 0]), 2, [2, 1]).dirty).toEqual([1]);
  });

  it('removes waypoints merging legs', () => {
    const r = snapped([0, 0], [1, 0], [2, 0], [3, 0]);
    const mid = removeWaypoint(r, 1)!;
    expect(mid.route.waypoints).toEqual([
      [0, 0],
      [2, 0],
      [3, 0],
    ]);
    expect(mid.route.legs).toHaveLength(2);
    expect(mid.dirty).toEqual([0]);
    const first = removeWaypoint(r, 0)!;
    expect(first.route.legs?.[0]).toBe(r.legs?.[1]);
    expect(first.dirty).toEqual([]);
    const last = removeWaypoint(r, 3)!;
    expect(last.route.legs).toHaveLength(2);
    expect(removeWaypoint(snapped([0, 0], [1, 0]), 0)).toBeNull();
  });

  it('finds the leg closest to a point', () => {
    expect(legIndexAt(snapped([0, 0], [1, 0], [2, 0]), [1.6, 0.0004])).toBe(1);
  });

  it('applies routing results only if the leg still exists', () => {
    const { route } = appendWaypoint(snapped([0, 0], [1, 0]), [2, 0]);
    expect(unroutedLegs(route)).toEqual([1]);
    const ok = applyLegResult(route, [1, 0], [2, 0], routed([1, 0], [2, 0]))!;
    expect(ok.legs?.[1].coordinates).toHaveLength(3);
    expect(unroutedLegs(ok)).toEqual([]);
    expect(applyLegResult(route, [5, 5], [2, 0], null)).toBeNull();
    const failed = applyLegResult(route, [1, 0], [2, 0], null)!;
    expect(failed.failedLegs).toEqual([1]);
    expect(unroutedLegs(failed)).toEqual([]);
  });

  it('never leaves a routed straight leg looking unrouted, and skips no-op updates', () => {
    const { route } = appendWaypoint(snapped([0, 0], [1, 0]), [2, 0]);
    const straight = {
      type: 'LineString' as const,
      coordinates: [
        [1, 0],
        [2, 0],
      ],
    };
    const r = applyLegResult(route, [1, 0], [2, 0], straight)!;
    expect(r.legs?.[1].coordinates).toHaveLength(3);
    expect(unroutedLegs(r)).toEqual([]);
    expect(applyLegResult(r, [1, 0], [2, 0], straight)).toBeNull();
  });

  it('normalizes inconsistent legs', () => {
    const r = { ...snapped([0, 0], [1, 0], [2, 0]), legs: [] };
    const { route, dirty } = normalizeLegs(r);
    expect(route.legs).toHaveLength(2);
    expect(dirty).toEqual([0, 1]);
  });

  it('keeps failed leg indices aligned on insert/remove', () => {
    const r = { ...snapped([0, 0], [1, 0], [2, 0], [3, 0]), failedLegs: [2] };
    expect(insertWaypoint(r, 0, [0.5, 0]).route.failedLegs).toEqual([3]);
    expect(removeWaypoint(r, 1)!.route.failedLegs).toEqual([1]);
  });
});

describe('waypoint order and names', () => {
  const A: LngLat = [0, 0];
  const B: LngLat = [1, 0];
  const C: LngLat = [2, 0];
  const D: LngLat = [3, 0];

  it('moves a waypoint, keeping the legs that stay consecutive', () => {
    const r = snapped(A, B, C, D);
    const { route, dirty } = reorderWaypoint(r, 3, 1); // A D B C
    expect(route.waypoints).toEqual([A, D, B, C]);
    expect(route.legs).toHaveLength(3);
    expect(route.legs![2]).toBe(r.legs![1]); // B->C reused
    expect(dirty).toEqual([0, 1]);
    expect(unroutedLegs(route)).toEqual([0, 1]);
    expect(route.geometry.coordinates[0]).toEqual(A);
    expect(route.geometry.coordinates.at(-1)).toEqual(C);
  });

  it('remaps failed legs that are kept and ignores no-op moves', () => {
    const r = { ...snapped(A, B, C, D), failedLegs: [2] }; // C->D failed
    const { route } = reorderWaypoint(r, 0, 1); // B A C D
    expect(route.failedLegs).toEqual([2]);
    expect(reorderWaypoint(r, 1, 1).route).toBe(r);
    expect(reorderWaypoint(r, 0, 9).route).toBe(r);
  });

  it('keeps custom names attached to their waypoint across edits', () => {
    let r = renameWaypoint(snapped(A, B, C), 1, '  Duomo ');
    expect(r.waypointNames).toEqual([null, 'Duomo', null]);
    r = reorderWaypoint(r, 1, 0).route;
    expect(r.waypointNames).toEqual(['Duomo', null, null]);
    r = insertWaypoint(r, 0, [0.5, 0]).route;
    expect(r.waypointNames).toEqual(['Duomo', null, null, null]);
    r = appendWaypoint(r, D).route;
    expect(r.waypointNames).toEqual(['Duomo', null, null, null, null]);
    r = reverseRoute(r);
    expect(r.waypointNames).toEqual([null, null, null, null, 'Duomo']);
    r = removeWaypoint(r, 0)!.route;
    expect(r.waypointNames).toEqual([null, null, null, 'Duomo']);
  });

  it('forgets the custom name when the waypoint is moved elsewhere or cleared', () => {
    const r = renameWaypoint(snapped(A, B, C), 1, 'Duomo');
    expect(moveWaypoint(r, 1, [1, 1]).route.waypointNames).toBeUndefined();
    expect(renameWaypoint(r, 1, '').waypointNames).toBeUndefined();
  });
});
