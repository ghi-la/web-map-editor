import { describe, expect, it } from 'vitest';
import { DEFAULT_NOTE_STYLE, DEFAULT_ROUTE_STYLE, type MapElement } from '@/stores/project';
import { displayName, elementBounds } from './element-bounds';

const route = (id: string, name?: string): MapElement => ({
  id,
  name,
  type: 'route',
  visible: true,
  locked: false,
  mode: 'polyline',
  geometry: {
    type: 'LineString',
    coordinates: [
      [1, 2],
      [3, 0],
    ],
  },
  style: DEFAULT_ROUTE_STYLE,
});

describe('layers helpers', () => {
  it('computes bounds', () => {
    expect(elementBounds(route('a'))).toEqual([1, 0, 3, 2]);
    const note: MapElement = {
      id: 'n',
      type: 'note',
      visible: true,
      locked: false,
      title: '',
      body: '',
      position: [5, 5],
      target: { lngLat: [4, 6] },
      style: DEFAULT_NOTE_STYLE,
    };
    expect(elementBounds(note)).toEqual([4, 5, 5, 6]);
  });

  it('builds display names with a stable detail for unnamed elements', () => {
    expect(displayName(route('b', 'Corteo'), 'Percorso')).toBe('Corteo');
    expect(displayName(route('a'), 'Percorso', 'en')).toMatch(/^Percorso · [\d,.]+ km$/);
  });
});
