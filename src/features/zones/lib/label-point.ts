import polylabel from 'polylabel';
import { area } from '@turf/area';
import type { MultiPolygon, Polygon, Position } from 'geojson';

/**
 * Visual center for a zone label (pole of inaccessibility), on the largest part of a
 * MultiPolygon. Precision is in degrees (~1 m).
 */
export function labelPoint(geometry: Polygon | MultiPolygon): Position {
  const rings =
    geometry.type === 'Polygon'
      ? geometry.coordinates
      : geometry.coordinates.reduce((best, p) =>
          area({ type: 'Polygon', coordinates: p }) > area({ type: 'Polygon', coordinates: best })
            ? p
            : best,
        );
  const [x, y] = polylabel(rings as [number, number][][], 0.00001);
  return [x, y];
}
