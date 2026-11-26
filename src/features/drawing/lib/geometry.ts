import type { Geometry, Position } from 'geojson';

const round = (n: number, precision: number) => {
  const f = 10 ** precision;
  return Math.round(n * f) / f;
};

function mapPositions(coords: unknown, fn: (p: Position) => Position): unknown {
  if (Array.isArray(coords) && typeof coords[0] === 'number') return fn(coords as Position);
  return (coords as unknown[]).map((c) => mapPositions(c, fn));
}

/** Round coordinates to ~1 cm (7 decimals): smaller JSON, and Terra Draw validates precision. */
export function roundCoords<G extends Geometry>(geometry: G, precision = 7): G {
  if (geometry.type === 'GeometryCollection') return geometry;
  return {
    ...geometry,
    coordinates: mapPositions(geometry.coordinates, (p) => [
      round(p[0], precision),
      round(p[1], precision),
    ]),
  } as G;
}

/** Half a screen pixel in degrees at the given zoom (512 px tiles): a good simplify tolerance. */
export function pixelToleranceDegrees(zoom: number, pixels = 0.75): number {
  return (360 / (512 * 2 ** zoom)) * pixels;
}
