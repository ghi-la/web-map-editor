import { z } from 'zod';

const ClientEnvSchema = z.object({
  NEXT_PUBLIC_BASEMAP_STYLE_URL: z
    .string()
    .includes('{name}')
    .default('https://tiles.openfreemap.org/styles/{name}'),
});

// Each variable must be referenced literally so Next can inline it in the client bundle.
export const clientEnv = ClientEnvSchema.parse({
  NEXT_PUBLIC_BASEMAP_STYLE_URL: process.env.NEXT_PUBLIC_BASEMAP_STYLE_URL || undefined,
});
