import { describe, expect, it } from 'vitest';
import fixture from '@/testing/fixtures/osrm-foot-3pts.json';
import { mapOrsDirections } from './ors';
import { mapOsrmRoute } from './osrm';
import { CoordsSchema } from './params';

describe('OSRM mapper', () => {
  it('builds one leg per pair of waypoints from the steps', () => {
    const r = mapOsrmRoute(fixture);
    expect(r.legs).toHaveLength(2);
    expect(r.distance).toBeGreaterThan(0);
    // Legs are continuous: end of leg 0 == start of leg 1.
    expect(r.legs[0].coordinates.at(-1)).toEqual(r.legs[1].coordinates[0]);
    for (const leg of r.legs) expect(leg.coordinates.length).toBeGreaterThanOrEqual(2);
  });

  it('reports routing errors', () => {
    expect(() => mapOsrmRoute({ code: 'NoRoute', message: 'Impossible route' })).toThrow(/NoRoute/);
  });
});

describe('ORS mapper', () => {
  it('splits the geometry using way_points', () => {
    const r = mapOrsDirections({
      features: [
        {
          geometry: {
            coordinates: [
              [0, 0],
              [1, 0],
              [2, 0],
              [3, 0],
            ],
          },
          properties: { summary: { distance: 10, duration: 5 }, way_points: [0, 2, 3] },
        },
      ],
    });
    expect(r.legs.map((l) => l.coordinates)).toEqual([
      [
        [0, 0],
        [1, 0],
        [2, 0],
      ],
      [
        [2, 0],
        [3, 0],
      ],
    ]);
  });
});

describe('coords param', () => {
  it('parses and validates', () => {
    expect(CoordsSchema.parse('9.1,45.4;9.2,45.5')).toEqual([
      [9.1, 45.4],
      [9.2, 45.5],
    ]);
    expect(CoordsSchema.safeParse('9.1,45.4').success).toBe(false);
    expect(CoordsSchema.safeParse('200,45;9,45').success).toBe(false);
  });
});
