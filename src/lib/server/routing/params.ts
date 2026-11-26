import 'server-only';
import { z } from 'zod';
import { RouteProfileSchema } from '@/stores/project/schema';
import { ROUTING_PROVIDERS } from '@/types/api';

export const RouteParamsSchema = z.object({
  provider: z.enum(ROUTING_PROVIDERS),
  profile: RouteProfileSchema,
});

const lngLat = z
  .string()
  .transform((s) => s.split(',').map(Number))
  .pipe(z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]));

/** "lng,lat;lng,lat;…" with 2 to 25 points. */
export const CoordsSchema = z
  .string()
  .transform((s) => s.split(';'))
  .pipe(z.array(lngLat).min(2).max(25));

export const CoordSchema = lngLat;
