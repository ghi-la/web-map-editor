import { describe, expect, it } from 'vitest';
import { autoName, distanceMeters, nearbyPlaces, type Place } from './nearby-places';

// ~111 m per 0.001° of latitude.
const place = (name: string, dLat: number, kind = 'museum'): Place => ({
  name,
  kind,
  lngLat: [9, 45 + dLat],
});

describe('nearby places', () => {
  it('measures distances in meters', () => {
    expect(distanceMeters([9, 45], [9, 45.001])).toBeCloseTo(111.2, 0);
  });

  it('sorts by distance, keeps the nearest occurrence of a name, drops far ones', () => {
    const places = [
      place('Far', 0.05),
      place('Chiesa', 0.002),
      place('Bar', 0.001),
      place('Chiesa', 0.0005, 'place_of_worship'),
    ];
    const r = nearbyPlaces(places, [9, 45]);
    expect(r.map((p) => p.name)).toEqual(['Chiesa', 'Bar']);
    expect(r[0].kind).toBe('place_of_worship');
  });

  it('names a waypoint only after a close enough place', () => {
    expect(autoName([place('Bar', 0.001)], [9, 45])).toBe('Bar');
    expect(autoName([place('Bar', 0.01)], [9, 45])).toBeUndefined();
  });
});
