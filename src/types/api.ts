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
