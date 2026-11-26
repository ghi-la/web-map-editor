import 'server-only';
import { z } from 'zod';

const ServerEnvSchema = z
  .object({
    ROUTING_PROVIDER: z.enum(['osrm', 'ors']).default('osrm'),
    ORS_API_KEY: z.string().trim().optional(),
    OSRM_BASE_URL: z.url().default('https://routing.openstreetmap.de'),
    ORS_BASE_URL: z.url().default('https://api.openrouteservice.org'),
    PHOTON_URL: z.url().default('https://photon.komoot.io'),
    NOMINATIM_URL: z.url().default('https://nominatim.openstreetmap.org'),
    UPSTREAM_USER_AGENT: z.string().min(3).default('EventMapEditor/0.1'),
  })
  .refine((e) => e.ROUTING_PROVIDER !== 'ors' || !!e.ORS_API_KEY, {
    message: 'ORS_API_KEY is required when ROUTING_PROVIDER=ors',
    path: ['ORS_API_KEY'],
  });

export type ServerEnv = z.infer<typeof ServerEnvSchema>;

let cached: ServerEnv | undefined;

/** Lazily parsed so that a misconfiguration surfaces as a clear error at first use. */
export function serverEnv(): ServerEnv {
  cached ??= ServerEnvSchema.parse({
    ...process.env,
    ORS_API_KEY: process.env.ORS_API_KEY || undefined,
  });
  return cached;
}
