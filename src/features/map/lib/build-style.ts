import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
import { BUILTIN_POI_LAYER_IDS, POI_CATEGORY_DEFS } from '@/config/poi-categories';
import { POI_CATEGORIES } from '@/stores/project';

export const VEIL_SOURCE = 'ev-veil';
export const VEIL_LAYER = 'ev-veil';
export const VEIL_OPACITY = 0.55;

/**
 * Prepare a base style for the editor:
 * - remove built-in POI layers (positron has none; we want the same POIs everywhere)
 * - insert our per-category POI layers (hidden; visibility is applied at runtime)
 * - insert a white "veil" below the labels used to dim the basemap
 */
export function buildEditorStyle(base: StyleSpecification): StyleSpecification {
  const layers = base.layers.filter((l) => !BUILTIN_POI_LAYER_IDS.includes(l.id));

  const firstSymbol = layers.findIndex((l) => l.type === 'symbol');
  const veilIndex = firstSymbol < 0 ? layers.length : firstSymbol;
  const veil: LayerSpecification = {
    id: VEIL_LAYER,
    type: 'fill',
    source: VEIL_SOURCE,
    paint: { 'fill-color': '#ffffff', 'fill-opacity': 0 },
  };
  layers.splice(veilIndex, 0, veil);

  // POIs go right below place labels so towns/neighbourhoods win collisions.
  const placeIndex = layers.findIndex(
    (l) =>
      'source-layer' in l &&
      (l['source-layer'] === 'place' || l['source-layer'] === 'aerodrome_label'),
  );
  const poiLayers = POI_CATEGORIES.flatMap((c) => {
    const def = POI_CATEGORY_DEFS[c];
    return def.kind === 'custom' ? def.layers : [];
  });
  layers.splice(placeIndex < 0 ? layers.length : placeIndex, 0, ...poiLayers);

  return {
    ...base,
    sources: {
      ...base.sources,
      [VEIL_SOURCE]: {
        type: 'geojson',
        data: {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [-180, -85],
                [180, -85],
                [180, 85],
                [-180, 85],
                [-180, -85],
              ],
            ],
          },
        },
      },
    },
    layers,
  };
}
