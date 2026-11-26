import { describe, expect, it } from 'vitest';
import {
  createEmptyProject,
  DEFAULT_NOTE_STYLE,
  DEFAULT_ZONE_LABEL,
  DEFAULT_ZONE_STYLE,
} from '@/stores/project';
import { toGeoJSON } from './geojson';

describe('toGeoJSON', () => {
  it('exports zones and notes with simplestyle properties', () => {
    const p = createEmptyProject({
      elements: [
        {
          id: 'z',
          type: 'zone',
          name: 'Piazza',
          visible: true,
          locked: false,
          origin: 'polygon',
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [0, 0],
                [1, 0],
                [1, 1],
                [0, 0],
              ],
            ],
          },
          style: DEFAULT_ZONE_STYLE,
          label: DEFAULT_ZONE_LABEL,
        },
        {
          id: 'n',
          type: 'note',
          visible: true,
          locked: false,
          title: 'Info',
          body: 'x',
          position: [1, 2],
          style: DEFAULT_NOTE_STYLE,
        },
      ],
    });
    const fc = toGeoJSON(p);
    expect(fc.features).toHaveLength(2);
    expect(fc.features[0].properties).toMatchObject({
      name: 'Piazza',
      fill: DEFAULT_ZONE_STYLE.fillColor,
    });
    expect(fc.features[1].geometry).toEqual({ type: 'Point', coordinates: [1, 2] });
  });
});
