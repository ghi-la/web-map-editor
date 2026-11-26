import { z } from 'zod';
import { cachedJson, errorResponse, jsonError } from '@/lib/server/http';
import { findAreasAt } from '@/lib/server/overpass';
import { clientKey, createRateLimiter } from '@/lib/server/rate-limit';

// Overpass can be slow when public instances are busy (we try several in sequence).
export const maxDuration = 30;

const QuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

const limiter = createRateLimiter({ capacity: 10, refillPerSecond: 0.5 });

export async function GET(req: Request) {
  if (!limiter(clientKey(req))) return jsonError(429, 'rate_limited', 'Too many requests');
  const parsed = QuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return jsonError(400, 'bad_request', 'lat and lon are required');
  try {
    const candidates = await findAreasAt(parsed.data.lat, parsed.data.lon);
    return cachedJson({ candidates }, 7 * 86_400);
  } catch (e) {
    return errorResponse(e);
  }
}
