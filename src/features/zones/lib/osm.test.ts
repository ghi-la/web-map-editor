import { describe, expect, it } from 'vitest';
import { formatArea, kindKey, partContaining } from './osm';

describe('osm helpers', () => {
  it('maps tags to categories', () => {
    expect(kindKey('building=yes')).toBe('building');
    expect(kindKey('place=square')).toBe('square');
    expect(kindKey('highway=pedestrian')).toBe('square');
    expect(kindKey('leisure=park')).toBe('park');
    expect(kindKey('leisure=pitch')).toBe('leisure');
    expect(kindKey('place=quarter')).toBe('district');
    expect(kindKey('foo=bar')).toBe('other');
  });

  it('formats areas with sensible units', () => {
    expect(formatArea(850, 'en')).toBe('850 m²');
    expect(formatArea(25_000, 'en')).toBe('2.5 ha');
    expect(formatArea(3_200_000, 'en')).toBe('3.2 km²');
  });
});

describe('partContaining', () => {
  it('picks the multipolygon part under the point', () => {
    const sq = (x: number) => [
      [
        [x, 0],
        [x + 1, 0],
        [x + 1, 1],
        [x, 1],
        [x, 0],
      ],
    ];
    const mp: GeoJSON.MultiPolygon = { type: 'MultiPolygon', coordinates: [sq(0), sq(5)] };
    expect(partContaining(mp, [5.5, 0.5])?.coordinates).toEqual(sq(5));
    expect(partContaining(mp, [3, 0.5])).toBeNull();
  });
});
