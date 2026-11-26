import { describe, expect, it } from 'vitest';
import { pixelToleranceDegrees, roundCoords } from './geometry';

describe('roundCoords', () => {
  it('rounds nested positions', () => {
    expect(
      roundCoords({
        type: 'LineString',
        coordinates: [
          [1.123456789, 2.987654321],
          [3, 4],
        ],
      }).coordinates,
    ).toEqual([
      [1.1234568, 2.9876543],
      [3, 4],
    ]);
    expect(
      roundCoords(
        {
          type: 'Polygon',
          coordinates: [
            [
              [0.123456789, 0],
              [1, 0],
              [1, 1],
              [0.123456789, 0],
            ],
          ],
        },
        2,
      ).coordinates[0][0],
    ).toEqual([0.12, 0]);
  });
});

describe('pixelToleranceDegrees', () => {
  it('halves with each zoom level', () => {
    expect(pixelToleranceDegrees(10) / pixelToleranceDegrees(11)).toBeCloseTo(2);
  });
});
