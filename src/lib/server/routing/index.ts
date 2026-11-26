import 'server-only';
import { serverEnv } from '@/config/env.server';
import type { RoutingProviderName } from '@/types/api';
import { createOrsProvider } from './ors';
import { createOsrmProvider } from './osrm';
import type { RoutingProvider } from './types';

export type { Coord, RoutingProvider } from './types';

/** Resolve the provider requested by the client; "default" follows ROUTING_PROVIDER. */
export function getRoutingProvider(name: RoutingProviderName): RoutingProvider | null {
  const env = serverEnv();
  const resolved = name === 'default' ? env.ROUTING_PROVIDER : name;
  if (resolved === 'ors') {
    if (!env.ORS_API_KEY) return null;
    return createOrsProvider({
      baseUrl: env.ORS_BASE_URL,
      apiKey: env.ORS_API_KEY,
      userAgent: env.UPSTREAM_USER_AGENT,
    });
  }
  return createOsrmProvider({ baseUrl: env.OSRM_BASE_URL, userAgent: env.UPSTREAM_USER_AGENT });
}
