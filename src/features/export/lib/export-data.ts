import { area } from '@turf/area';
import { length } from '@turf/length';
import { PROFILE_SPEED_KMH } from '@/config/routing';
import type { MapElement, Note, Project, RouteProfile } from '@/stores/project';
import type { LegendItem } from './compose';

export type Labels = {
  zone: string;
  route: string;
  note: string;
  profiles: Record<RouteProfile, string>;
};

const nf = (locale: string, n: number, d = 0) =>
  n.toLocaleString(locale, { maximumFractionDigits: d });

export function formatArea(m2: number, locale: string) {
  return m2 < 10_000
    ? `${nf(locale, m2)} m²`
    : m2 < 1e6
      ? `${nf(locale, m2 / 1e4, 1)} ha`
      : `${nf(locale, m2 / 1e6, 2)} km²`;
}
export function formatKm(km: number, locale: string) {
  return km < 1 ? `${nf(locale, km * 1000)} m` : `${nf(locale, km, 2)} km`;
}
export function formatMinutes(min: number) {
  const m = Math.max(1, Math.round(min));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`;
}

export function elementLabel(el: MapElement, labels: Labels): string {
  if (el.type === 'note') return el.title || el.name || labels.note;
  return el.name || (el.type === 'zone' ? labels.zone : labels.route);
}

/** Legend entries: visible zones and routes, topmost first. */
export function legendItems(project: Project, labels: Labels, locale: string): LegendItem[] {
  return project.elements
    .filter((e) => e.visible && e.type !== 'note')
    .slice()
    .reverse()
    .map((el): LegendItem => {
      if (el.type === 'zone') {
        return {
          kind: 'zone',
          label: elementLabel(el, labels),
          stroke: el.style.strokeColor,
          fill: el.style.fillColor,
          fillOpacity: el.style.fillOpacity,
          dash: el.style.strokeDash,
        };
      }
      const r = el as Extract<MapElement, { type: 'route' }>;
      const km = length({ type: 'Feature', properties: {}, geometry: r.geometry });
      return {
        kind: 'route',
        label: elementLabel(r, labels),
        detail: formatKm(km, locale),
        stroke: r.style.color,
        dash: r.style.dash,
      };
    });
}

export type RouteInfo = { label: string; color: string; length: string; times: string[] };

export function routeInfos(project: Project, labels: Labels, locale: string): RouteInfo[] {
  return project.elements.flatMap((el) => {
    if (el.type !== 'route' || !el.visible) return [];
    const km = length({ type: 'Feature', properties: {}, geometry: el.geometry });
    const profiles: RouteProfile[] = el.profile ? [el.profile] : ['foot', 'bike'];
    return [
      {
        label: elementLabel(el, labels),
        color: el.style.color,
        length: formatKm(km, locale),
        times: profiles.map(
          (p) => `${labels.profiles[p]}: ~${formatMinutes((km / PROFILE_SPEED_KMH[p]) * 60)}`,
        ),
      },
    ];
  });
}

export function zoneArea(el: Extract<MapElement, { type: 'zone' }>, locale: string) {
  return formatArea(area(el.geometry), locale);
}

export function visibleNotes(project: Project): Note[] {
  return project.elements.filter(
    (e): e is Note => e.type === 'note' && e.visible && !!(e.title || e.body),
  );
}

/** Same rule as the on-screen cards. */
export function noteScaleAt(note: Note, zoom: number) {
  if (!note.style.scaleWithZoom || note.style.refZoom === undefined) return 1;
  return Math.min(2.5, Math.max(0.3, 2 ** (zoom - note.style.refZoom)));
}
