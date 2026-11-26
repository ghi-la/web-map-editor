'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api-client';
import { GeocodeResponseSchema } from '@/types/api';

export function useGeocode(q: string, lang: string, bias?: [number, number]) {
  const query = q.trim();
  // Round the bias so small pans don't create new cache entries.
  const lon = bias ? Math.round(bias[0] * 10) / 10 : undefined;
  const lat = bias ? Math.round(bias[1] * 10) / 10 : undefined;
  return useQuery({
    queryKey: ['geocode', query, lang, lon, lat],
    queryFn: ({ signal }) =>
      apiGet('/api/geocode', { q: query, lang, lon, lat }, GeocodeResponseSchema, signal),
    enabled: query.length >= 3,
    staleTime: 60 * 60_000,
    retry: 1,
  });
}
