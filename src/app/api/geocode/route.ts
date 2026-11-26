import { z } from 'zod';
import { geocode } from '@/lib/server/geocode';
import { cachedJson, errorResponse, jsonError } from '@/lib/server/http';
import { clientKey, createRateLimiter } from '@/lib/server/rate-limit';

const QuerySchema = z.object({
  q: z.string().trim().min(2).max(200),
  lang: z.enum(['it', 'en']).default('it'),
  lon: z.coerce.number().min(-180).max(180).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
});

const limiter = createRateLimiter({ capacity: 20, refillPerSecond: 2 });

export async function GET(req: Request) {
  if (!limiter(clientKey(req))) return jsonError(429, 'rate_limited', 'Too many requests');
  const parsed = QuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success)
    return jsonError(400, 'bad_request', parsed.error.issues[0]?.message ?? 'Invalid query');
  const { q, lang, lon, lat } = parsed.data;
  try {
    const results = await geocode({
      q,
      lang,
      bias: lon !== undefined && lat !== undefined ? [lon, lat] : undefined,
    });
    return cachedJson({ results }, 86_400);
  } catch (e) {
    return errorResponse(e);
  }
}
