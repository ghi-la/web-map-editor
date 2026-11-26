import type { z } from 'zod';
import { ApiErrorSchema } from '@/types/api';

export class ApiClientError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

/** GET a local /api endpoint and validate its JSON body. */
export async function apiGet<T>(
  path: string,
  params: Record<string, string | number | undefined>,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) qs.set(k, String(v));
  const res = await fetch(`${path}?${qs}`, { signal });
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = ApiErrorSchema.safeParse(body);
    throw new ApiClientError(
      err.success ? err.data.error.code : 'upstream_error',
      err.success ? err.data.error.message : `HTTP ${res.status}`,
      res.status,
    );
  }
  return schema.parse(body);
}
