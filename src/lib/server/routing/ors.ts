import 'server-only';
import { z } from 'zod';
import type { LineString } from 'geojson';
import type { RouteProfile } from '@/stores/project';
import { fetchUpstreamJson, UpstreamError } from '../http';
import type { RoutingProvider } from './types';

const ORS_PROFILE: Record<RouteProfile, string> = {
  foot: 'foot-walking',
  bike: 'cycling-regular',
  car: 'driving-car',
};

const OrsDirectionsSchema = z.object({
  features: z
    .array(
      z.object({
        geometry: z.object({ coordinates: z.array(z.array(z.number())) }),
        properties: z.object({
          summary: z.object({ distance: z.number().default(0), duration: z.number().default(0) }),
          /** Index in the geometry of each input coordinate. */
          way_points: z.array(z.number().int()),
        }),
      }),
    )
    .min(1),
});

const OrsSnapSchema = z.object({
  locations: z.array(z.object({ location: z.tuple([z.number(), z.number()]) }).nullable()),
});

/** Split ORS's single geometry into legs using the way_points indices. */
export function mapOrsDirections(raw: unknown): {
  legs: LineString[];
  distance: number;
  duration: number;
} {
  const parsed = OrsDirectionsSchema.safeParse(raw);
  if (!parsed.success) throw new UpstreamError('Invalid ORS response', 'invalid');
  const f = parsed.data.features[0];
  const coords = f.geometry.coordinates.map((c) => [c[0], c[1]]);
  const wp = f.properties.way_points;
  const legs: LineString[] = [];
  for (let i = 0; i < wp.length - 1; i++) {
    const slice = coords.slice(wp[i], wp[i + 1] + 1);
    legs.push({ type: 'LineString', coordinates: slice.length > 1 ? slice : [slice[0], slice[0]] });
  }
  return { legs, distance: f.properties.summary.distance, duration: f.properties.summary.duration };
}

export function createOrsProvider(opts: {
  baseUrl: string;
  apiKey: string;
  userAgent: string;
}): RoutingProvider {
  const base = opts.baseUrl.replace(/\/$/, '');
  const headers = { Authorization: opts.apiKey, 'Content-Type': 'application/json' };
  return {
    async route(profile, coords) {
      const raw = await fetchUpstreamJson(`${base}/v2/directions/${ORS_PROFILE[profile]}/geojson`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ coordinates: coords, instructions: false }),
        userAgent: opts.userAgent,
        timeoutMs: 10_000,
      });
      return mapOrsDirections(raw);
    },
    async nearest(profile, coord) {
      const raw = await fetchUpstreamJson(`${base}/v2/snap/${ORS_PROFILE[profile]}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ locations: [coord], radius: 200 }),
        userAgent: opts.userAgent,
        timeoutMs: 6_000,
      });
      const parsed = OrsSnapSchema.safeParse(raw);
      if (!parsed.success) throw new UpstreamError('Invalid ORS snap response', 'invalid');
      return parsed.data.locations[0]?.location ?? null;
    },
  };
}
