import 'server-only';
import { z } from 'zod';
import type { LineString, Position } from 'geojson';
import type { RouteProfile } from '@/stores/project';
import { fetchUpstreamJson, UpstreamError } from '../http';
import type { Coord, RoutingProvider } from './types';

/** FOSSGIS runs one OSRM instance per profile: routed-foot, routed-bike, routed-car. */
const OSRM_PROFILE: Record<RouteProfile, string> = { foot: 'foot', bike: 'bike', car: 'car' };

const OsrmRouteSchema = z.object({
  code: z.string(),
  message: z.string().optional(),
  routes: z
    .array(
      z.object({
        distance: z.number(),
        duration: z.number(),
        legs: z.array(
          z.object({
            steps: z.array(
              z.object({ geometry: z.object({ coordinates: z.array(z.array(z.number())) }) }),
            ),
          }),
        ),
      }),
    )
    .optional(),
});

const OsrmNearestSchema = z.object({
  code: z.string(),
  waypoints: z
    .array(z.object({ location: z.tuple([z.number(), z.number()]), distance: z.number() }))
    .optional(),
});

const fmt = (c: Coord) => `${c[0].toFixed(6)},${c[1].toFixed(6)}`;

/** Build each leg's geometry by concatenating its steps (OSRM only returns a full overview). */
export function mapOsrmRoute(raw: unknown): {
  legs: LineString[];
  distance: number;
  duration: number;
} {
  const parsed = OsrmRouteSchema.safeParse(raw);
  if (!parsed.success) throw new UpstreamError('Invalid OSRM response', 'invalid');
  const route = parsed.data.routes?.[0];
  if (parsed.data.code !== 'Ok' || !route) {
    throw new UpstreamError(
      `OSRM: ${parsed.data.code} ${parsed.data.message ?? ''}`.trim(),
      'invalid',
    );
  }
  const legs = route.legs.map<LineString>((leg) => {
    const coords: Position[] = [];
    for (const step of leg.steps) {
      for (const p of step.geometry.coordinates) {
        const last = coords[coords.length - 1];
        if (!last || last[0] !== p[0] || last[1] !== p[1]) coords.push([p[0], p[1]]);
      }
    }
    if (coords.length === 1) coords.push(coords[0]);
    return { type: 'LineString', coordinates: coords };
  });
  return { legs, distance: route.distance, duration: route.duration };
}

export function createOsrmProvider(opts: { baseUrl: string; userAgent: string }): RoutingProvider {
  const base = (profile: RouteProfile) =>
    `${opts.baseUrl.replace(/\/$/, '')}/routed-${OSRM_PROFILE[profile]}`;
  return {
    async route(profile, coords) {
      const url = `${base(profile)}/route/v1/driving/${coords.map(fmt).join(';')}?overview=false&steps=true&geometries=geojson&continue_straight=false`;
      return mapOsrmRoute(
        await fetchUpstreamJson(url, { userAgent: opts.userAgent, timeoutMs: 10_000 }),
      );
    },
    async nearest(profile, coord) {
      const url = `${base(profile)}/nearest/v1/driving/${fmt(coord)}?number=1`;
      const parsed = OsrmNearestSchema.safeParse(
        await fetchUpstreamJson(url, { userAgent: opts.userAgent, timeoutMs: 6_000 }),
      );
      if (!parsed.success) throw new UpstreamError('Invalid OSRM nearest response', 'invalid');
      const wp = parsed.data.waypoints?.[0];
      // Further than 200 m: the user probably clicked in a park/square on purpose.
      return wp && wp.distance <= 200 ? wp.location : null;
    },
  };
}
