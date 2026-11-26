import 'server-only';
import { z } from 'zod';
import { serverEnv } from '@/config/env.server';
import type { GeocodeResult } from '@/types/api';
import { createThrottle } from './rate-limit';
import { fetchUpstreamJson, UpstreamError, withFallback } from './http';

// ---- Photon ----
const PhotonSchema = z.object({
  features: z.array(
    z.object({
      geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
      properties: z
        .object({
          osm_type: z.string().optional(),
          osm_id: z.number().optional(),
          name: z.string().optional(),
          street: z.string().optional(),
          housenumber: z.string().optional(),
          postcode: z.string().optional(),
          city: z.string().optional(),
          county: z.string().optional(),
          state: z.string().optional(),
          country: z.string().optional(),
          /** [minLon, maxLat, maxLon, minLat] */
          extent: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
        })
        .loose(),
    }),
  ),
});

export function mapPhoton(raw: unknown): GeocodeResult[] {
  const parsed = PhotonSchema.safeParse(raw);
  if (!parsed.success) throw new UpstreamError('Invalid Photon response', 'invalid');
  return parsed.data.features.map((f, i) => {
    const p = f.properties;
    const street = [p.street, p.housenumber].filter(Boolean).join(' ');
    const name = p.name || street || p.city || p.country || '?';
    const rest = [p.name ? street : '', p.city, p.state, p.country].filter(
      (x, idx, arr) => x && x !== name && arr.indexOf(x) === idx,
    );
    return {
      id: p.osm_type && p.osm_id ? `${p.osm_type}${p.osm_id}` : `photon-${i}`,
      name,
      label: [name, ...rest].join(', '),
      center: f.geometry.coordinates,
      bbox: p.extent ? [p.extent[0], p.extent[3], p.extent[2], p.extent[1]] : undefined,
    };
  });
}

// ---- Nominatim ----
const NominatimSchema = z.array(
  z
    .object({
      place_id: z.number(),
      lat: z.string(),
      lon: z.string(),
      name: z.string().optional(),
      display_name: z.string(),
      /** [south, north, west, east] as strings */
      boundingbox: z.tuple([z.string(), z.string(), z.string(), z.string()]).optional(),
    })
    .loose(),
);

export function mapNominatim(raw: unknown): GeocodeResult[] {
  const parsed = NominatimSchema.safeParse(raw);
  if (!parsed.success) throw new UpstreamError('Invalid Nominatim response', 'invalid');
  return parsed.data.map((r) => {
    const bb = r.boundingbox?.map(Number);
    return {
      id: `nominatim-${r.place_id}`,
      name: r.name || r.display_name.split(',')[0],
      label: r.display_name,
      center: [Number(r.lon), Number(r.lat)],
      bbox: bb ? [bb[2], bb[0], bb[3], bb[1]] : undefined,
    };
  });
}

const nominatimThrottle = createThrottle(1100);

export async function geocode(params: {
  q: string;
  lang: 'it' | 'en';
  bias?: [number, number];
}): Promise<GeocodeResult[]> {
  const env = serverEnv();
  const ua = env.UPSTREAM_USER_AGENT;

  const photon = async () => {
    const u = new URL('/api/', env.PHOTON_URL);
    u.searchParams.set('q', params.q);
    u.searchParams.set('limit', '8');
    // Photon supports only default/de/en/fr: "default" returns local names, right for Italy.
    u.searchParams.set('lang', params.lang === 'en' ? 'en' : 'default');
    if (params.bias) {
      u.searchParams.set('lon', String(params.bias[0]));
      u.searchParams.set('lat', String(params.bias[1]));
    }
    return mapPhoton(await fetchUpstreamJson(u.toString(), { userAgent: ua, timeoutMs: 6000 }));
  };

  const nominatim = async () => {
    const u = new URL('/search', env.NOMINATIM_URL);
    u.searchParams.set('q', params.q);
    u.searchParams.set('format', 'jsonv2');
    u.searchParams.set('limit', '8');
    u.searchParams.set('accept-language', params.lang);
    return nominatimThrottle(async () =>
      mapNominatim(await fetchUpstreamJson(u.toString(), { userAgent: ua, timeoutMs: 8000 })),
    );
  };

  return withFallback([photon, nominatim]);
}
