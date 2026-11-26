'use client';

import type { QueryClient } from '@tanstack/react-query';
import { apiGet } from '@/lib/api-client';
import type { LngLat, RouteProfile } from '@/stores/project';
import { NearestResponseSchema, RouteResponseSchema } from '@/types/api';

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;
const fmt = (p: LngLat) => `${r6(p[0])},${r6(p[1])}`;

/** Route a single leg. Cached forever: same endpoints + profile -> same geometry. */
export function fetchLeg(qc: QueryClient, profile: RouteProfile, a: LngLat, b: LngLat) {
  const coords = `${fmt(a)};${fmt(b)}`;
  return qc.fetchQuery({
    queryKey: ['route-leg', profile, coords],
    queryFn: ({ signal }) =>
      apiGet(`/api/route/default/${profile}`, { coords }, RouteResponseSchema, signal),
    staleTime: Infinity,
    gcTime: 60 * 60_000,
    retry: 2,
  });
}

/** Snap a point to the street network; falls back to the raw point on failure. */
export async function snapToStreet(
  qc: QueryClient,
  profile: RouteProfile,
  p: LngLat,
): Promise<LngLat> {
  try {
    const { location } = await qc.fetchQuery({
      queryKey: ['nearest', profile, fmt(p)],
      queryFn: ({ signal }) =>
        apiGet(
          `/api/route/default/${profile}/nearest`,
          { coord: fmt(p) },
          NearestResponseSchema,
          signal,
        ),
      staleTime: Infinity,
      retry: 1,
    });
    return location ? [r6(location[0]), r6(location[1])] : p;
  } catch {
    return p;
  }
}
