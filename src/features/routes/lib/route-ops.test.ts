import { describe, expect, it } from 'vitest';
import type { LineString } from 'geojson';
import {
  createRoute,
  endBearing,
  estimateMinutes,
  formatDistance,
  formatDuration,
  joinLegs,
  reverseRoute,
  routeLengthKm,
} from './route-ops';

const line = (...c: number[][]): LineString => ({ type: 'LineString', coordinates: c });

describe('route ops', () => {
  it('creates routes with defaults', () => {
    const r = createRoute({ mode: 'polyline', geometry: line([0, 0], [1, 1]), color: '#000000' });
    expect(r).toMatchObject({
      type: 'route',
      mode: 'polyline',
      style: { color: '#000000', arrows: { enabled: true } },
    });
  });

  it('reverses geometry, waypoints, legs and failed leg indices', () => {
    const r = createRoute({
      mode: 'snapped',
      geometry: line([0, 0], [1, 0], [2, 0]),
      waypoints: [
        [0, 0],
        [1, 0],
        [2, 0],
      ],
      legs: [line([0, 0], [1, 0]), line([1, 0], [2, 0])],
    });
    const rev = reverseRoute({ ...r, failedLegs: [0] });
    expect(rev.geometry.coordinates).toEqual([
      [2, 0],
      [1, 0],
      [0, 0],
    ]);
    expect(rev.waypoints).toEqual([
      [2, 0],
      [1, 0],
      [0, 0],
    ]);
    expect(rev.legs?.map((l) => l.coordinates)).toEqual([
      [
        [2, 0],
        [1, 0],
      ],
      [
        [1, 0],
        [0, 0],
      ],
    ]);
    expect(rev.failedLegs).toEqual([1]);
    expect(reverseRoute(rev).geometry).toEqual(r.geometry);
  });

  it('joins legs without duplicating joints', () => {
    expect(joinLegs([line([0, 0], [1, 0]), line([1, 0], [2, 0])]).coordinates).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
    ]);
  });

  it('measures and estimates', () => {
    const km = routeLengthKm(line([0, 0], [0, 0.009]));
    expect(km).toBeCloseTo(1, 1);
    expect(estimateMinutes(4.5, 'foot')).toBeCloseTo(60);
    expect(formatDistance(0.42, 'it')).toBe('420 m');
    expect(formatDistance(1.234, 'en')).toBe('1.23 km');
    expect(formatDuration(75)).toBe('1 h 15');
    expect(formatDuration(0.2)).toBe('1 min');
  });

  it('computes the end bearing', () => {
    expect(endBearing(line([0, 0], [0, 1]))).toBeCloseTo(0);
    expect(endBearing(line([0, 0], [1, 0]))).toBeCloseTo(90);
  });
});
