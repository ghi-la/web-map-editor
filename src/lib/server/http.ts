import 'server-only';
import type { ApiError } from '@/types/api';

export class UpstreamError extends Error {
  constructor(
    message: string,
    readonly kind: 'timeout' | 'http' | 'invalid',
    readonly status?: number,
  ) {
    super(message);
    this.name = 'UpstreamError';
  }
}

export async function fetchUpstream(
  url: string,
  init: RequestInit & { timeoutMs?: number; userAgent: string },
): Promise<Response> {
  const { timeoutMs = 10_000, userAgent, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: { 'User-Agent': userAgent, Accept: 'application/json', ...rest.headers },
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
  } catch (e) {
    const timeout =
      e instanceof DOMException && (e.name === 'TimeoutError' || e.name === 'AbortError');
    throw new UpstreamError(
      timeout ? 'Upstream timeout' : 'Upstream unreachable',
      timeout ? 'timeout' : 'http',
    );
  }
  if (!res.ok) throw new UpstreamError(`Upstream HTTP ${res.status}`, 'http', res.status);
  return res;
}

export async function fetchUpstreamJson(
  url: string,
  init: Parameters<typeof fetchUpstream>[1],
): Promise<unknown> {
  const res = await fetchUpstream(url, init);
  try {
    return await res.json();
  } catch {
    throw new UpstreamError('Upstream returned invalid JSON', 'invalid');
  }
}

/** Try each upstream in order until one succeeds. */
export async function withFallback<T>(attempts: Array<() => Promise<T>>): Promise<T> {
  let last: unknown;
  for (const attempt of attempts) {
    try {
      return await attempt();
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

export function jsonError(status: number, code: ApiError['error']['code'], message: string) {
  return Response.json({ error: { code, message } } satisfies ApiError, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export function errorResponse(e: unknown): Response {
  if (e instanceof UpstreamError) {
    return e.kind === 'timeout'
      ? jsonError(504, 'upstream_timeout', e.message)
      : jsonError(502, 'upstream_error', e.message);
  }
  console.error(e);
  return jsonError(502, 'upstream_error', 'Unexpected upstream failure');
}

export function cachedJson(body: unknown, maxAgeSeconds: number) {
  return Response.json(body, {
    headers: {
      'Cache-Control': `public, max-age=${Math.min(maxAgeSeconds, 3600)}, s-maxage=${maxAgeSeconds}, stale-while-revalidate=${maxAgeSeconds}`,
    },
  });
}
