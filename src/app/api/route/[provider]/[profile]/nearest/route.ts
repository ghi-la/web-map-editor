import { cachedJson, errorResponse, jsonError } from '@/lib/server/http';
import { clientKey, createRateLimiter } from '@/lib/server/rate-limit';
import { getRoutingProvider } from '@/lib/server/routing';
import { CoordSchema, RouteParamsSchema } from '@/lib/server/routing/params';

const limiter = createRateLimiter({ capacity: 40, refillPerSecond: 4 });

export async function GET(
  req: Request,
  ctx: RouteContext<'/api/route/[provider]/[profile]/nearest'>,
) {
  if (!limiter(clientKey(req))) return jsonError(429, 'rate_limited', 'Too many requests');
  const params = RouteParamsSchema.safeParse(await ctx.params);
  if (!params.success) return jsonError(400, 'bad_request', 'Unknown provider or profile');
  const coord = CoordSchema.safeParse(new URL(req.url).searchParams.get('coord') ?? '');
  if (!coord.success) return jsonError(400, 'bad_request', 'coord must be "lng,lat"');
  const provider = getRoutingProvider(params.data.provider);
  if (!provider) return jsonError(400, 'bad_request', 'Routing provider not configured');
  try {
    const location = await provider.nearest(params.data.profile, coord.data as [number, number]);
    return cachedJson({ location }, 86_400);
  } catch (e) {
    return errorResponse(e);
  }
}
