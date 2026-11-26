import { z } from 'zod';

/** Normalized error body returned by every /api route. */
export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.enum([
      'bad_request',
      'rate_limited',
      'upstream_error',
      'upstream_timeout',
      'not_found',
    ]),
    message: z.string(),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const GeocodeResultSchema = z.object({
  id: z.string(),
  name: z.string(),
  label: z.string(),
  center: z.tuple([z.number(), z.number()]),
  /** [west, south, east, north] */
  bbox: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
});
export type GeocodeResult = z.infer<typeof GeocodeResultSchema>;
export const GeocodeResponseSchema = z.object({ results: z.array(GeocodeResultSchema) });
export type GeocodeResponse = z.infer<typeof GeocodeResponseSchema>;

const GeoPolygon = z.object({
  type: z.literal('Polygon'),
  coordinates: z.array(z.array(z.array(z.number()))),
});
const GeoMultiPolygon = z.object({
  type: z.literal('MultiPolygon'),
  coordinates: z.array(z.array(z.array(z.array(z.number())))),
});

export const OsmCandidateSchema = z.object({
  osmType: z.enum(['way', 'relation']),
  osmId: z.number().int(),
  name: z.string().optional(),
  /** Main descriptive tag, e.g. "building=yes", "place=square". */
  kind: z.string(),
  areaM2: z.number(),
  tags: z.record(z.string(), z.string()),
  geometry: z.union([GeoPolygon, GeoMultiPolygon]),
});
export type OsmCandidate = z.infer<typeof OsmCandidateSchema>;
export const OsmCandidatesResponseSchema = z.object({ candidates: z.array(OsmCandidateSchema) });
export type OsmCandidatesResponse = z.infer<typeof OsmCandidatesResponseSchema>;
