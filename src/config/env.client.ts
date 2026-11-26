import { z } from 'zod';

const ClientEnvSchema = z.object({
  NEXT_PUBLIC_BASEMAP_STYLE_URL: z
    .string()
    .includes('{name}')
    .default('https://tiles.openfreemap.org/styles/{name}'),
  /** "off" hides the satellite basemap (e.g. on a public deployment). */
  NEXT_PUBLIC_SATELLITE: z.enum(['on', 'off']).default('on'),
  /** XYZ raster tiles with {z}/{x}/{y}. Default: Esri World Imagery (no key). */
  NEXT_PUBLIC_SATELLITE_TILES_URL: z
    .string()
    .includes('{z}')
    .default(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ),
  NEXT_PUBLIC_SATELLITE_ATTRIBUTION: z
    .string()
    .default('Imagery © Esri, Maxar, Earthstar Geographics, and the GIS User Community'),
  NEXT_PUBLIC_SATELLITE_MAXZOOM: z.coerce.number().int().min(1).max(24).default(19),
});

// Each variable must be referenced literally so Next can inline it in the client bundle.
export const clientEnv = ClientEnvSchema.parse({
  NEXT_PUBLIC_BASEMAP_STYLE_URL: process.env.NEXT_PUBLIC_BASEMAP_STYLE_URL || undefined,
  NEXT_PUBLIC_SATELLITE: process.env.NEXT_PUBLIC_SATELLITE || undefined,
  NEXT_PUBLIC_SATELLITE_TILES_URL: process.env.NEXT_PUBLIC_SATELLITE_TILES_URL || undefined,
  NEXT_PUBLIC_SATELLITE_ATTRIBUTION: process.env.NEXT_PUBLIC_SATELLITE_ATTRIBUTION || undefined,
  NEXT_PUBLIC_SATELLITE_MAXZOOM: process.env.NEXT_PUBLIC_SATELLITE_MAXZOOM || undefined,
});
