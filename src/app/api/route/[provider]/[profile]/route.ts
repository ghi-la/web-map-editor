import { cachedJson, errorResponse, jsonError } from '@/lib/server/http';
import { clientKey, createRateLimiter } from '@/lib/server/rate-limit';
import { getRoutingProvider } from '@/lib/server/routing';
import { CoordsSchema, RouteParamsSchema } from '@/lib/server/routing/params';

const limiter = createRateLimiter({ capacity: 40, refillPerSecond: 4 });

export async function GET(req: Request, ctx: RouteContext<'/api/route/[provider]/[profile]'>) {
  if (!limiter(clientKey(req))) return jsonError(429, 'rate_limited', 'Too many requests');
  const params = RouteParamsSchema.safeParse(await ctx.params);
  if (!params.success) return jsonError(400, 'bad_request', 'Unknown provider or profile');
  const coords = CoordsSchema.safeParse(new URL(req.url).searchParams.get('coords') ?? '');
  if (!coords.success)
    return jsonError(400, 'bad_request', 'coords must be "lng,lat;lng,lat" (2-25 points)');
  const provider = getRoutingProvider(params.data.provider);
  if (!provider) return jsonError(400, 'bad_request', 'Routing provider not configured');
  try {
    const result = await provider.route(params.data.profile, coords.data as [number, number][]);
    // Same input -> same output: cache at the edge (OSM data changes slowly).
    return cachedJson(result, 86_400);
  } catch (e) {
    return errorResponse(e);
  }
}
