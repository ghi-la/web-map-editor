import { describe, expect, it } from 'vitest';
import type { Polygon } from 'geojson';
import { applyZoneEdit, createZone } from './zone-factory';
import { labelPoint } from './label-point';

const square: Polygon = {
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
};

describe('zones lib', () => {
  it('creates zones with color and defaults', () => {
    const z = createZone({ geometry: square, origin: 'rectangle', color: '#ff0000' });
    expect(z.type).toBe('zone');
    expect(z.style.fillColor).toBe('#ff0000');
    expect(z.style.strokeColor).toBe('#ff0000');
    expect(z.id).toMatch(/^zone_/);
  });

  it('simplifies freehand shapes', () => {
    const ring = Array.from({ length: 200 }, (_, i) => {
      const a = (i / 200) * Math.PI * 2;
      return [Math.cos(a) * 0.01 + Math.sin(i) * 1e-7, Math.sin(a) * 0.01];
    });
    ring.push(ring[0]);
    const z = createZone({
      geometry: { type: 'Polygon', coordinates: [ring] },
      origin: 'freehand',
      simplifyTolerance: 0.0002,
    });
    expect((z.geometry as Polygon).coordinates[0].length).toBeLessThan(60);
  });

  it('turns edited generated shapes into polygons and drops the OSM ref', () => {
    const z = createZone({
      geometry: square,
      origin: 'osm',
      osmRef: { type: 'way', id: 1, tags: {} },
    });
    const edited = applyZoneEdit(z, square);
    expect(edited.origin).toBe('polygon');
    expect(edited.osmRef).toBeUndefined();
  });

  it('puts the label inside the polygon', () => {
    const [x, y] = labelPoint(square);
    expect(x).toBeCloseTo(0.005, 3);
    expect(y).toBeCloseTo(0.005, 3);
  });
});
