import 'server-only';
import osmtogeojson from 'osmtogeojson';
import { area } from '@turf/area';
import { z } from 'zod';
import type { MultiPolygon, Polygon } from 'geojson';
import { serverEnv } from '@/config/env.server';
import type { OsmCandidate } from '@/types/api';
import { fetchUpstream, UpstreamError } from './http';

/** Keys that make an area worth highlighting, in order of preference for the "kind" label. */
const KIND_KEYS = [
  'building',
  'place',
  'area:highway',
  'highway',
  'leisure',
  'amenity',
  'tourism',
  'historic',
  'man_made',
  'public_transport',
  'natural',
  'landuse',
] as const;

const WAY_KEYS = KIND_KEYS.join('|');
const REL_KEYS = 'building|leisure|amenity|landuse|place|tourism|historic|highway|natural|man_made';

/** Areas larger than this are not useful as event zones (cities, regions, peninsulas…). */
export const MAX_CANDIDATE_AREA_M2 = 5_000_000;
export const MAX_CANDIDATES = 8;

export function buildIsInQuery(lat: number, lon: number): string {
  const p = `${lat.toFixed(6)},${lon.toFixed(6)}`;
  return `[out:json][timeout:10];
is_in(${p})->.a;
(way(pivot.a);rel(pivot.a);)->.b;
(
  way.b[~"^(${WAY_KEYS})$"~"."];
  rel.b[~"^(${REL_KEYS})$"~"."][type=multipolygon];
);
out geom;`;
}

const OverpassSchema = z.object({ elements: z.array(z.looseObject({ type: z.string() })) });

function kindOf(tags: Record<string, string>): string | null {
  if (tags.boundary === 'administrative') return null;
  for (const key of KIND_KEYS) if (tags[key]) return `${key}=${tags[key]}`;
  return null;
}

export function parseCandidates(raw: unknown): OsmCandidate[] {
  const parsed = OverpassSchema.safeParse(raw);
  if (!parsed.success) throw new UpstreamError('Invalid Overpass response', 'invalid');
  const fc = osmtogeojson(parsed.data as Parameters<typeof osmtogeojson>[0]);
  const candidates: OsmCandidate[] = [];
  for (const f of fc.features) {
    const g = f.geometry;
    if (!g || (g.type !== 'Polygon' && g.type !== 'MultiPolygon')) continue;
    const [osmType, idStr] = String(f.id ?? '').split('/');
    if (osmType !== 'way' && osmType !== 'relation') continue;
    const tags: Record<string, string> = {};
    for (const [k, v] of Object.entries(f.properties ?? {})) {
      if (typeof v === 'string' && k !== 'id') tags[k] = v;
    }
    const kind = kindOf(tags);
    if (!kind) continue;
    const areaM2 = area(g);
    if (areaM2 <= 0 || areaM2 > MAX_CANDIDATE_AREA_M2) continue;
    candidates.push({
      osmType,
      osmId: Number(idStr),
      name: tags.name,
      kind,
      areaM2: Math.round(areaM2),
      tags,
      geometry: g as Polygon | MultiPolygon,
    });
  }
  return candidates.sort((a, b) => a.areaM2 - b.areaM2).slice(0, MAX_CANDIDATES);
}

/** Small in-memory cache (per server instance) on top of the HTTP cache headers. */
const memo = new Map<string, OsmCandidate[]>();

export async function findAreasAt(lat: number, lon: number): Promise<OsmCandidate[]> {
  const key = `${lat.toFixed(5)},${lon.toFixed(5)}`;
  const hit = memo.get(key);
  if (hit) return hit;

  const env = serverEnv();
  const body = new URLSearchParams({ data: buildIsInQuery(lat, lon) });
  let lastError: unknown;
  // Public instances are often saturated: try them in order, moving on quickly on 429/5xx.
  for (const url of env.OVERPASS_URLS) {
    try {
      const res = await fetchUpstream(url, {
        method: 'POST',
        body,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        userAgent: env.UPSTREAM_USER_AGENT,
        timeoutMs: 8_000,
      });
      const text = await res.text();
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        // Overpass reports overload/timeouts as HTML/text with status 200 sometimes.
        throw new UpstreamError('Overpass returned a non-JSON response', 'invalid');
      }
      const result = parseCandidates(json);
      if (memo.size > 500) memo.clear();
      memo.set(key, result);
      return result;
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError ?? new UpstreamError('No Overpass instance configured', 'http');
}
