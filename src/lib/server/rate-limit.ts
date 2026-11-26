import 'server-only';

/**
 * Soft, per-instance token bucket. On serverless this only smooths bursts from a single
 * client hitting the same warm instance; it is a courtesy to the free upstreams, not security.
 */
export function createRateLimiter({
  capacity,
  refillPerSecond,
}: {
  capacity: number;
  refillPerSecond: number;
}) {
  const buckets = new Map<string, { tokens: number; ts: number }>();
  return function take(key: string, now = Date.now()): boolean {
    if (buckets.size > 10_000) buckets.clear();
    const b = buckets.get(key) ?? { tokens: capacity, ts: now };
    b.tokens = Math.min(capacity, b.tokens + ((now - b.ts) / 1000) * refillPerSecond);
    b.ts = now;
    const ok = b.tokens >= 1;
    if (ok) b.tokens -= 1;
    buckets.set(key, b);
    return ok;
  };
}

export function clientKey(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip') ||
    'anon'
  );
}

/** Serializes calls so that at most one starts every `intervalMs` (Nominatim: 1 req/s). */
export function createThrottle(intervalMs: number) {
  let next = 0;
  return async function throttle<T>(fn: () => Promise<T>): Promise<T> {
    const now = Date.now();
    const wait = Math.max(0, next - now);
    next = Math.max(now, next) + intervalMs;
    if (wait) await new Promise((r) => setTimeout(r, wait));
    return fn();
  };
}
