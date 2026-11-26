import { describe, expect, it } from 'vitest';
import {
  createEmptyProject,
  DEFAULT_ROUTE_STYLE,
  DEFAULT_ZONE_LABEL,
  DEFAULT_ZONE_STYLE,
} from '@/stores/project';
import { formatMinutes, legendItems, routeInfos } from './export-data';

const labels = {
  zone: 'Zona',
  route: 'Percorso',
  note: 'Post-it',
  profiles: { foot: 'A piedi', bike: 'In bici', car: 'In auto' },
};

describe('export data', () => {
  const p = createEmptyProject({
    elements: [
      {
        id: 'z',
        type: 'zone',
        visible: true,
        locked: false,
        origin: 'polygon',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [0, 0],
              [0.01, 0],
              [0.01, 0.01],
              [0, 0],
            ],
          ],
        },
        style: DEFAULT_ZONE_STYLE,
        label: DEFAULT_ZONE_LABEL,
      },
      {
        id: 'r',
        type: 'route',
        name: 'Corteo',
        visible: true,
        locked: false,
        mode: 'snapped',
        profile: 'foot',
        geometry: {
          type: 'LineString',
          coordinates: [
            [0, 0],
            [0, 0.009],
          ],
        },
        style: DEFAULT_ROUTE_STYLE,
      },
      {
        id: 'h',
        type: 'route',
        visible: false,
        locked: false,
        mode: 'polyline',
        geometry: {
          type: 'LineString',
          coordinates: [
            [0, 0],
            [1, 1],
          ],
        },
        style: DEFAULT_ROUTE_STYLE,
      },
    ],
  });

  it('lists visible zones and routes, topmost first', () => {
    const items = legendItems(p, labels, 'it');
    expect(items.map((i) => [i.kind, i.label])).toEqual([
      ['route', 'Corteo'],
      ['zone', 'Zona'],
    ]);
    expect(items[0].detail).toBe('1 km');
  });

  it('describes routes with length and time', () => {
    expect(routeInfos(p, labels, 'it')).toEqual([
      {
        label: 'Corteo',
        color: DEFAULT_ROUTE_STYLE.color,
        length: '1 km',
        times: ['A piedi: ~13 min'],
      },
    ]);
    expect(formatMinutes(125)).toBe('2 h 05');
  });
});
