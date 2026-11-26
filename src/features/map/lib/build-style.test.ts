import { describe, expect, it } from 'vitest';
import type { StyleSpecification } from 'maplibre-gl';
import { buildEditorStyle, VEIL_LAYER } from './build-style';

const base: StyleSpecification = {
  version: 8,
  sources: { openmaptiles: { type: 'vector', url: 'x' } },
  layers: [
    { id: 'background', type: 'background' },
    { id: 'road', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation' },
    { id: 'poi_r1', type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi' },
    {
      id: 'highway-name-minor',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'transportation_name',
    },
    { id: 'label_other', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place' },
  ],
};

describe('buildEditorStyle', () => {
  const style = buildEditorStyle(base);
  const ids = style.layers.map((l) => l.id);

  it('removes built-in POI layers', () => {
    expect(ids).not.toContain('poi_r1');
  });

  it('puts the veil below the first label layer', () => {
    expect(ids.indexOf(VEIL_LAYER)).toBe(ids.indexOf('highway-name-minor') - 1);
    expect(style.sources[VEIL_LAYER]).toBeDefined();
  });

  it('inserts our POI layers, hidden, below place labels', () => {
    const poi = ids.filter((id) => id.startsWith('ev-poi-'));
    expect(poi).toContain('ev-poi-museums');
    expect(poi).toContain('ev-poi-housenumbers');
    expect(Math.max(...poi.map((p) => ids.indexOf(p)))).toBeLessThan(ids.indexOf('label_other'));
    const layer = style.layers.find((l) => l.id === 'ev-poi-food');
    expect(layer && 'layout' in layer && layer.layout?.visibility).toBe('none');
  });

  it('does not mutate the base style', () => {
    expect(base.layers.map((l) => l.id)).toContain('poi_r1');
  });
});
