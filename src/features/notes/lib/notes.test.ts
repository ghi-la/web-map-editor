import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROUTE_STYLE,
  DEFAULT_ZONE_LABEL,
  DEFAULT_ZONE_STYLE,
  type MapElement,
} from '@/stores/project';
import { bearing, connectorTarget, createNote, noteScale } from './notes';

const zone: MapElement = {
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
        [0, 0.01],
        [0, 0],
      ],
    ],
  },
  style: DEFAULT_ZONE_STYLE,
  label: DEFAULT_ZONE_LABEL,
};
const route: MapElement = {
  id: 'r',
  type: 'route',
  visible: true,
  locked: false,
  mode: 'polyline',
  geometry: {
    type: 'LineString',
    coordinates: [
      [0, 0.02],
      [0.01, 0.02],
    ],
  },
  style: DEFAULT_ROUTE_STYLE,
};

describe('notes', () => {
  it('points to the closest point of a zone outline', () => {
    const [x, y] = connectorTarget({ target: { elementId: 'z' } }, [0.005, -0.01], [zone])!;
    expect(x).toBeCloseTo(0.005, 4);
    expect(y).toBeCloseTo(0, 4);
  });

  it('points to the closest point of a route', () => {
    const [x, y] = connectorTarget({ target: { elementId: 'r' } }, [0.02, 0.03], [route])!;
    expect(x).toBeCloseTo(0.01, 4);
    expect(y).toBeCloseTo(0.02, 4);
  });

  it('handles point targets, missing targets and no target', () => {
    expect(connectorTarget({ target: { lngLat: [1, 2] } }, [0, 0], [])).toEqual([1, 2]);
    expect(connectorTarget({ target: { elementId: 'gone' } }, [0, 0], [])).toBeNull();
    expect(connectorTarget({}, [0, 0], [])).toBeNull();
  });

  it('computes bearings and zoom scale', () => {
    expect(bearing([0, 0], [0, 1])).toBeCloseTo(0);
    expect(bearing([0, 0], [-1, 0])).toBeCloseTo(270);
    const n = createNote({ position: [0, 0], zoom: 15 });
    expect(noteScale(n, 17)).toBe(1);
    n.style.scaleWithZoom = true;
    expect(noteScale(n, 16)).toBe(2);
    expect(noteScale(n, 5)).toBe(0.3);
  });
});
