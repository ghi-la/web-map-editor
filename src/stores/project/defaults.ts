import { createId } from '@/utils/id';
import {
  CURRENT_SCHEMA_VERSION,
  POI_CATEGORIES,
  type Note,
  type PoiCategory,
  type Project,
  type RouteStyle,
  type ZoneStyle,
} from './schema';

export const DEFAULT_POI: Record<PoiCategory, boolean> = Object.fromEntries(
  POI_CATEGORIES.map((c) => [
    c,
    ['museums', 'monuments', 'attractions', 'streetNames', 'placeNames'].includes(c),
  ]),
) as Record<PoiCategory, boolean>;

/** Accessible default palette (good contrast on light basemaps, distinguishable for common CVD). */
export const PALETTE = [
  '#d32f2f',
  '#f57c00',
  '#fbc02d',
  '#388e3c',
  '#0097a7',
  '#1976d2',
  '#512da8',
  '#c2185b',
  '#5d4037',
  '#455a64',
  '#000000',
  '#ffffff',
] as const;

export const DEFAULT_ZONE_STYLE: ZoneStyle = {
  fillColor: '#1976d2',
  fillOpacity: 0.25,
  strokeColor: '#1976d2',
  strokeWidth: 2,
  strokeDash: false,
};

export const DEFAULT_ZONE_LABEL = { show: true, color: '#0d2b4e', size: 14 };

export const DEFAULT_ROUTE_STYLE: RouteStyle = {
  color: '#d32f2f',
  width: 5,
  opacity: 0.9,
  dash: false,
  casing: true,
  arrows: { enabled: true, spacing: 120, size: 1 },
};

export const DEFAULT_NOTE_STYLE: Note['style'] = {
  background: '#fff59d',
  textColor: '#212121',
  connectorColor: '#424242',
  width: 200,
  scaleWithZoom: false,
};

export const DEFAULT_VIEW: Project['view'] = {
  center: [12.4964, 41.9028], // Rome
  zoom: 13,
  bearing: 0,
  pitch: 0,
};

export function createEmptyProject(overrides: Partial<Project> = {}): Project {
  const now = new Date().toISOString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: createId('prj'),
    name: '',
    createdAt: now,
    updatedAt: now,
    view: DEFAULT_VIEW,
    basemap: 'liberty',
    dimBasemap: false,
    satelliteLabels: true,
    poi: { ...DEFAULT_POI },
    hiddenPois: [],
    elements: [],
    ...overrides,
  };
}
