import { describe, expect, it } from 'vitest';
import { partContaining } from './osm';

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
