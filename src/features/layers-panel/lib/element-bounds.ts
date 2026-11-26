import { area } from '@turf/area';
import { bbox } from '@turf/bbox';
import { length } from '@turf/length';
import type { MapElement } from '@/stores/project';

/** [west, south, east, north] of an element. */
export function elementBounds(el: MapElement): [number, number, number, number] {
  if (el.type === 'note') {
    const pts = [el.position, ...(el.target && 'lngLat' in el.target ? [el.target.lngLat] : [])];
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  return bbox(el.geometry) as [number, number, number, number];
}

function measure(el: MapElement, locale: string): string | null {
  const nf = (n: number, d = 0) => n.toLocaleString(locale, { maximumFractionDigits: d });
  if (el.type === 'zone') {
    const m2 = area(el.geometry);
    return m2 < 10_000
      ? `${nf(m2)} m²`
      : m2 < 1_000_000
        ? `${nf(m2 / 10_000, 1)} ha`
        : `${nf(m2 / 1e6, 2)} km²`;
  }
  if (el.type === 'route') {
    const km = length({ type: 'Feature', properties: {}, geometry: el.geometry });
    return km < 1 ? `${nf(km * 1000)} m` : `${nf(km, 2)} km`;
  }
  return null;
}

/**
 * Display name: explicit name or note title; otherwise the type with a stable detail
 * (area, length) so that unnamed elements stay recognisable when the list is reordered.
 */
export function displayName(el: MapElement, typeLabel: string, locale = 'it'): string {
  const explicit = el.type === 'note' ? el.title || el.name : el.name;
  if (explicit) return explicit;
  const detail = measure(el, locale);
  return detail ? `${typeLabel} · ${detail}` : typeLabel;
}
