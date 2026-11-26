import { nearestPointOnLine } from '@turf/nearest-point-on-line';
import type { MultiLineString, Position } from 'geojson';
import {
  DEFAULT_NOTE_STYLE,
  type LngLat,
  type MapElement,
  type Note,
  type NoteTarget,
} from '@/stores/project';
import { createId } from '@/utils/id';

export function createNote(params: { position: LngLat; target?: NoteTarget; zoom: number }): Note {
  return {
    id: createId('note'),
    type: 'note',
    visible: true,
    locked: false,
    title: '',
    body: '',
    position: params.position,
    target: params.target,
    style: { ...DEFAULT_NOTE_STYLE, refZoom: Math.round(params.zoom * 10) / 10 },
  };
}

/** Outline(s) of a zone as a MultiLineString. */
function outline(zone: Extract<MapElement, { type: 'zone' }>): MultiLineString {
  const polys =
    zone.geometry.type === 'Polygon' ? [zone.geometry.coordinates] : zone.geometry.coordinates;
  return { type: 'MultiLineString', coordinates: polys.flat() };
}

/**
 * Where the connector of a note points to: the closest point of the target zone outline or
 * route line, the target point, or nothing.
 */
export function connectorTarget(
  note: Pick<Note, 'target'>,
  from: LngLat,
  elements: readonly MapElement[],
): LngLat | null {
  const target = note.target;
  if (!target) return null;
  if ('lngLat' in target) return target.lngLat;
  const el = elements.find((e) => e.id === target.elementId);
  if (!el) return null;
  let p: Position;
  if (el.type === 'zone') p = nearestPointOnLine(outline(el), from).geometry.coordinates;
  else if (el.type === 'route') p = nearestPointOnLine(el.geometry, from).geometry.coordinates;
  else p = el.position;
  return [p[0], p[1]];
}

/** Bearing (degrees from north) from a to b, for the arrowhead. */
export function bearing(a: LngLat, b: LngLat): number {
  const toRad = Math.PI / 180;
  const y = Math.sin((b[0] - a[0]) * toRad) * Math.cos(b[1] * toRad);
  const x =
    Math.cos(a[1] * toRad) * Math.sin(b[1] * toRad) -
    Math.sin(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.cos((b[0] - a[0]) * toRad);
  return (Math.atan2(y, x) / toRad + 360) % 360;
}

/** Scale factor for notes that grow/shrink with the map, clamped to stay usable. */
export function noteScale(note: Note, zoom: number): number {
  if (!note.style.scaleWithZoom || note.style.refZoom === undefined) return 1;
  return Math.min(2.5, Math.max(0.3, 2 ** (zoom - note.style.refZoom)));
}
